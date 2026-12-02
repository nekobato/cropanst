import { contextBridge, ipcRenderer, type IpcRendererEvent } from "electron";
import type { CropperApi, CropperState, StreamApi } from "../shared/selection";
import { domReady } from "./utils";
import { useLoading } from "./loading";

const { appendLoading, removeLoading } = useLoading();

(async () => {
  await domReady();

  appendLoading();
})();

contextBridge.exposeInMainWorld("removeLoading", removeLoading);
contextBridge.exposeInMainWorld("cropper", {
  ready: () => ipcRenderer.send("cropper:ready"),
  send: (action) => ipcRenderer.send("cropper:action", action),
  onState(listener) {
    const handler = (_event: IpcRendererEvent, state: CropperState) =>
      listener(state);
    ipcRenderer.on("cropper:state", handler);
    return () => ipcRenderer.removeListener("cropper:state", handler);
  },
} satisfies CropperApi);
contextBridge.exposeInMainWorld("stream", {
  getCapture: () => ipcRenderer.invoke("stream:get-capture"),
  ready: () => ipcRenderer.send("stream:ready"),
  failed: (message) => ipcRenderer.send("stream:failed", message),
  close: () => ipcRenderer.send("stream:close"),
} satisfies StreamApi);
