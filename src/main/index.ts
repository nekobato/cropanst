import {
  Menu,
  Tray,
  app,
  desktopCapturer,
  dialog,
  ipcMain,
  screen,
  session,
  type BrowserWindow,
  type WebContents,
} from "electron";
import log from "electron-log";
import { join } from "node:path";
import {
  getDisplayLayout,
  getRestorableSelection,
  type CaptureWindowData,
  type SavedSelection,
  type Selection,
} from "../shared/selection";
import { checkUpdate } from "./autoupdater";
import { createCropper } from "./cropper";
import { getDisplaySizePhysical } from "./displayMetrics";
import { readSavedSelection, writeSavedSelection } from "./savedSelection";
import { isDevelopment, rendererRoot, serverUrl } from "./static";
import { createWindow as createFrameWindow } from "./windows/frameWindow";
import { createWindow as createStreamWindow } from "./windows/streamWindow";

if (process.platform === "win32") app.setAppUserModelId(app.getName());

if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}

Menu.setApplicationMenu(null);

type Capture = {
  window: BrowserWindow;
  frame: BrowserWindow;
  data: CaptureWindowData;
  selection: SavedSelection;
  ready: boolean;
};

// The tray stays available when every window has closed.
app.on("window-all-closed", () => {});

function initializeApplication() {
  Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: "appMenu" }]));

  let saved = readSavedSelection();
  let capture: Capture | null = null;
  let quitting = false;
  const iconRoot = serverUrl
    ? join(app.getAppPath(), "src/renderer/public/icons")
    : join(rendererRoot, "icons");
  const icon =
    process.platform === "darwin"
      ? "mac/cropTemplate.png"
      : process.platform === "win32"
        ? "win/icon.ico"
        : "png/32x32.png";
  const tray = new Tray(join(iconRoot, icon));
  tray.setToolTip("Crop and Stream");
  if (process.platform === "win32") {
    tray.on("click", () => tray.popUpContextMenu());
  }

  const cropper = createCropper({
    restore: (displays) => getRestorableSelection(saved, displays),
    onCancel: () => app.dock?.hide(),
    onConfirm: startCapture,
  });

  function openSelection() {
    if (quitting) return;
    if (capture) {
      const { window } = capture;
      if (window.isMinimized()) window.restore();
      window.show();
    } else {
      cropper.open();
    }
  }

  function updateTrayMenu() {
    const items: Electron.MenuItemConstructorOptions[] = [
      {
        label: capture ? "共有用ウィンドウを表示" : "範囲選択を開く",
        click: openSelection,
      },
    ];
    if (capture)
      items.push({ label: "共有を終了", click: () => capture?.window.close() });
    items.push(
      { type: "separator" },
      { label: "終了", click: () => app.quit() }
    );
    tray.setContextMenu(Menu.buildFromTemplate(items));
  }

  function startCapture(
    selection: Selection,
    display: Electron.Display,
    layout: string
  ) {
    const { bounds } = selection;
    const data = {
      boundsDip: bounds,
      displaySizeDip: {
        width: display.bounds.width,
        height: display.bounds.height,
      },
      displaySizePhysical: getDisplaySizePhysical(display),
    };
    const frame = createFrameWindow({
      ...bounds,
      x: bounds.x + display.bounds.x,
      y: bounds.y + display.bounds.y,
    });
    const window = createStreamWindow(bounds);
    capture = {
      window,
      frame,
      data,
      selection: { ...selection, layout },
      ready: false,
    };
    updateTrayMenu();

    window.once("closed", () => {
      capture = null;
      if (!frame.isDestroyed()) frame.destroy();
      if (!quitting) {
        app.dock?.hide();
        updateTrayMenu();
      }
    });
  }

  function captureFor(sender: WebContents): Capture | null {
    return capture?.window.webContents === sender ? capture : null;
  }

  ipcMain.handle(
    "stream:get-capture",
    (event) => captureFor(event.sender)?.data ?? null
  );
  ipcMain.on("stream:close", (event) =>
    captureFor(event.sender)?.window.close()
  );
  ipcMain.on("stream:ready", (event) => {
    const active = captureFor(event.sender);
    if (!active || active.ready) return;
    active.ready = true;
    if (active.selection.layout === getDisplayLayout(screen.getAllDisplays())) {
      saved = active.selection;
      writeSavedSelection(active.selection);
    }
  });
  ipcMain.on("stream:failed", (event, message: string) => {
    const active = captureFor(event.sender);
    if (!active) return;
    log.error("Failed to open the sharing window", message);
    void dialog
      .showMessageBox(active.window, {
        type: "error",
        message: "共有用ウィンドウを開けませんでした",
        detail: "画面収録の権限と対象モニターの接続を確認してください。",
        buttons: ["閉じる"],
      })
      .catch((error) => log.error(error))
      .finally(() => {
        if (!active.window.isDestroyed()) active.window.close();
      });
  });

  session.defaultSession.setDisplayMediaRequestHandler((request, callback) => {
    const active = capture;
    if (!active || request.frame !== active.window.webContents.mainFrame) {
      callback(null);
      return;
    }

    void desktopCapturer
      .getSources({
        types: ["screen"],
        thumbnailSize: { width: 0, height: 0 },
      })
      .then(
        (sources) => {
          const layoutMatches =
            active.selection.layout ===
            getDisplayLayout(screen.getAllDisplays());
          const video =
            capture === active && layoutMatches
              ? sources.find(
                  (source) =>
                    source.display_id === String(active.selection.displayId)
                )
              : undefined;
          callback(video ? { video } : null);
        },
        (error) => {
          log.error("Failed to enumerate capture displays", error);
          callback(null);
        }
      );
  });

  app.on("second-instance", openSelection);
  app.on("activate", () => {
    if (app.dock?.isVisible()) openSelection();
  });
  app.on("before-quit", () => {
    quitting = true;
  });

  updateTrayMenu();
  openSelection();
  checkUpdate();
}

void app
  .whenReady()
  .then(initializeApplication)
  .catch((error: unknown) => {
    log.error("Failed to initialize application", error);
    app.quit();
  });

if (isDevelopment) {
  if (process.platform === "win32") {
    process.on("message", (data) => {
      if (data === "graceful-exit") app.quit();
    });
  } else {
    process.on("SIGTERM", () => app.quit());
  }
}
