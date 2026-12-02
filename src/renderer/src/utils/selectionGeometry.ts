import type { Point, Rect, Size } from "../../../shared/selection";

export type ResizeHandle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function drawBounds(start: Point, end: Point): Rect {
  return {
    x: Math.min(start.x, end.x),
    y: Math.min(start.y, end.y),
    width: Math.abs(start.x - end.x),
    height: Math.abs(start.y - end.y),
  };
}

export function moveBounds(bounds: Rect, delta: Point, size: Size): Rect {
  return {
    ...bounds,
    x: clamp(bounds.x + delta.x, 0, size.width - bounds.width),
    y: clamp(bounds.y + delta.y, 0, size.height - bounds.height),
  };
}

export function resizeBounds(
  bounds: Rect,
  delta: Point,
  handle: ResizeHandle,
  size: Size
): Rect {
  const right = bounds.x + bounds.width;
  const bottom = bounds.y + bounds.height;
  const x = handle.includes("w")
    ? clamp(bounds.x + delta.x, 0, right - 1)
    : bounds.x;
  const y = handle.includes("n")
    ? clamp(bounds.y + delta.y, 0, bottom - 1)
    : bounds.y;
  const nextRight = handle.includes("e")
    ? clamp(right + delta.x, x + 1, size.width)
    : right;
  const nextBottom = handle.includes("s")
    ? clamp(bottom + delta.y, y + 1, size.height)
    : bottom;
  return { x, y, width: nextRight - x, height: nextBottom - y };
}
