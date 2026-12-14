import { app, BrowserWindow } from "electron";
import type { Size } from "../../shared/selection";
import { isDevelopment, pageRoot, preload } from "../static";

/** Create the shareable preview at the selected size in DIP. */
export const createWindow = (size: Size): BrowserWindow => {
  const win = new BrowserWindow({
    title: "Crop & Stream",
    webPreferences: {
      preload: preload,
    },
    show: false,
    fullscreenable: false,
    resizable: false,
    frame: false,
    hasShadow: true,
    focusable: true,
  });

  win.setContentSize(size.width, size.height);
  win.center();

  if (isDevelopment) {
    win.loadURL(pageRoot + "#/stream");
  } else {
    win.loadFile(pageRoot, { hash: "/stream" });
  }

  win.webContents.on("did-finish-load", () => {
    win.show();
    if (app.dock) {
      app.dock.show();
    }
    win.focus();
  });

  return win;
};
