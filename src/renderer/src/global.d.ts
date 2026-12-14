import type { CropperApi, StreamApi } from "../../shared/selection";

declare global {
  interface Window {
    cropper: CropperApi;
    stream: StreamApi;
    removeLoading: () => void;
  }
}
