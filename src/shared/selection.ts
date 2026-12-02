export type Point = { x: number; y: number };
export type Size = { width: number; height: number };
export type Rect = Point & Size;

export type Selection = { displayId: number; bounds: Rect };
export type SavedSelection = Selection & { layout: string };

export type DisplayGeometry = {
  id: number;
  bounds: Rect;
  scaleFactor: number;
  rotation: number;
};

export type CropperState = {
  revision: number;
  selection: Selection | null;
  canRestore: boolean;
};

export type CropperAction = { revision: number } & (
  | { type: "activate" | "new" | "restore" | "cancel" }
  | { type: "select" | "confirm"; bounds: Rect }
);

export type CaptureWindowData = {
  boundsDip: Rect;
  displaySizeDip: Size;
  displaySizePhysical: Size;
};

export type CropperApi = {
  ready: () => void;
  send: (action: CropperAction) => void;
  onState: (listener: (state: CropperState) => void) => () => void;
};

export type StreamApi = {
  getCapture: () => Promise<CaptureWindowData | null>;
  ready: () => void;
  failed: (message: string) => void;
  close: () => void;
};

export function containsSelection(size: Size, bounds: unknown): bounds is Rect {
  if (!bounds || typeof bounds !== "object") return false;

  const { x, y, width, height } = bounds as Rect;
  return (
    [x, y, width, height].every(Number.isSafeInteger) &&
    x >= 0 &&
    y >= 0 &&
    width > 0 &&
    height > 0 &&
    x + width <= size.width &&
    y + height <= size.height
  );
}

export function getDisplayLayout(displays: readonly DisplayGeometry[]): string {
  return JSON.stringify(
    [...displays]
      .sort((first, second) => first.id - second.id)
      .map(({ id, bounds, scaleFactor, rotation }) => [
        id,
        bounds.x,
        bounds.y,
        bounds.width,
        bounds.height,
        scaleFactor,
        rotation,
      ])
  );
}

export function getRestorableSelection(
  saved: unknown,
  displays: readonly DisplayGeometry[]
): Selection | null {
  if (!saved || typeof saved !== "object") return null;

  const { displayId, layout, bounds } = saved as Partial<SavedSelection>;
  if (layout !== getDisplayLayout(displays)) return null;

  const display = displays.find(({ id }) => id === displayId);
  if (
    !display ||
    display.id === -1 ||
    !containsSelection(display.bounds, bounds)
  ) {
    return null;
  }

  return { displayId: display.id, bounds };
}

export function getInitialBounds(size: Size): Rect {
  const width = Math.max(
    1,
    Math.round(Math.min(1280, size.width * 0.68, (size.height * 0.55 * 16) / 9))
  );
  const height = Math.max(1, Math.round((width * 9) / 16));
  return {
    x: Math.floor((size.width - width) / 2),
    y: Math.floor((size.height - height) / 2),
    width,
    height,
  };
}
