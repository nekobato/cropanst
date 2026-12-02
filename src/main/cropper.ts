import {
  ipcMain,
  screen,
  type BrowserWindow,
  type IpcMainEvent,
} from "electron";
import {
  containsSelection,
  getDisplayLayout,
  getInitialBounds,
  type CropperAction,
  type CropperState,
  type Selection,
} from "../shared/selection";
import { createWindow } from "./windows/cropperWindow";

type Options = {
  restore: (displays: Electron.Display[]) => Selection | null;
  onCancel: () => void;
  onConfirm: (
    selection: Selection,
    display: Electron.Display,
    layout: string
  ) => void;
};

export function createCropper({ restore, onCancel, onConfirm }: Options) {
  const windows = new Map<number, BrowserWindow>();
  let state: CropperState | null = null;
  let layout = "";
  let revision = 0;

  function focusSelection() {
    const window = state?.selection && windows.get(state.selection.displayId);
    if (window?.isVisible()) window.focus();
  }

  function publish(selection: Selection | null, displays: Electron.Display[]) {
    state = {
      revision: ++revision,
      selection,
      canRestore: restore(displays) !== null,
    };
    for (const window of windows.values()) {
      window.webContents.send("cropper:state", state);
    }
    focusSelection();
  }

  function synchronizeWindows(displays: Electron.Display[]) {
    const ids = new Set(displays.map(({ id }) => id));
    for (const [id, window] of windows) {
      if (!ids.has(id)) {
        windows.delete(id);
        window.destroy();
      }
    }
    for (const display of displays) {
      const window = windows.get(display.id);
      if (window) {
        window.setBounds(display.bounds);
      } else {
        const created = createWindow(display);
        windows.set(display.id, created);
        created.once("closed", () => {
          if (windows.get(display.id) === created) windows.delete(display.id);
        });
      }
    }
  }

  function selectDisplay(
    display: Electron.Display,
    displays: Electron.Display[]
  ) {
    publish(
      { displayId: display.id, bounds: getInitialBounds(display.bounds) },
      displays
    );
  }

  function displayAtPointer() {
    return screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  }

  function open() {
    const displays = screen.getAllDisplays();
    const nextLayout = getDisplayLayout(displays);
    if (state) {
      if (updateLayout(displays, nextLayout)) return;
      if (windows.size !== displays.length) synchronizeWindows(displays);
      focusSelection();
      return;
    }
    layout = nextLayout;
    selectDisplay(displayAtPointer(), displays);
    synchronizeWindows(displays);
  }

  function close() {
    state = null;
    for (const window of windows.values()) window.destroy();
    windows.clear();
  }

  function updateLayout(displays: Electron.Display[], nextLayout: string) {
    if (!state || layout === nextLayout) return false;
    const active = displays.find(
      ({ id }) => id === state?.selection?.displayId
    );
    layout = nextLayout;
    synchronizeWindows(displays);
    selectDisplay(active ?? displayAtPointer(), displays);
    return true;
  }

  function onDisplayChange() {
    if (!state) return;
    const displays = screen.getAllDisplays();
    updateLayout(displays, getDisplayLayout(displays));
  }

  function windowForSender(event: IpcMainEvent) {
    return [...windows].find(
      ([, window]) => window.webContents === event.sender
    );
  }

  ipcMain.on("cropper:ready", (event) => {
    const entry = windowForSender(event);
    if (!entry || !state) return;
    const [id, window] = entry;
    event.sender.send("cropper:state", state);
    if (state.selection?.displayId === id) window.show();
    else window.showInactive();
  });

  ipcMain.on("cropper:action", (event, action: CropperAction) => {
    const entry = windowForSender(event);
    if (!entry || !state || !action) return;

    if (action.type === "cancel") {
      close();
      onCancel();
      return;
    }
    if (action.revision !== state.revision) return;

    const displays = screen.getAllDisplays();
    if (updateLayout(displays, getDisplayLayout(displays))) return;
    const display = displays.find(({ id }) => id === entry[0]);
    if (!display) return;
    const isActive = state.selection?.displayId === display.id;

    switch (action.type) {
      case "activate":
        if (state.selection && !isActive) selectDisplay(display, displays);
        break;
      case "new":
        if (isActive) publish(null, displays);
        break;
      case "restore": {
        const last = isActive && restore(displays);
        if (last) publish(last, displays);
        break;
      }
      case "select":
        if (
          !state.selection &&
          containsSelection(display.bounds, action.bounds)
        ) {
          publish({ displayId: display.id, bounds: action.bounds }, displays);
        }
        break;
      case "confirm":
        if (isActive && containsSelection(display.bounds, action.bounds)) {
          close();
          onConfirm(
            { displayId: display.id, bounds: action.bounds },
            display,
            layout
          );
        }
        break;
    }
  });

  screen.on("display-added", onDisplayChange);
  screen.on("display-removed", onDisplayChange);
  screen.on("display-metrics-changed", onDisplayChange);

  return { open };
}
