import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { drawBounds, moveBounds, resizeBounds } from "./selectionGeometry.ts";

const size = { width: 800, height: 600 };
const bounds = { x: 100, y: 120, width: 300, height: 200 };

describe("editing a selection", () => {
  it("normalizes a drag from the bottom right to the top left", () => {
    assert.deepEqual(
      drawBounds({ x: 400, y: 320 }, { x: 100, y: 120 }),
      bounds
    );
  });

  it("keeps all edges on-screen when moving the selection", () => {
    assert.deepEqual(moveBounds(bounds, { x: 800, y: -800 }, size), {
      ...bounds,
      x: 500,
      y: 0,
    });
  });

  it("preserves the opposite corner and never flips or crosses the display edge", () => {
    assert.deepEqual(resizeBounds(bounds, { x: 400, y: -200 }, "nw", size), {
      x: 399,
      y: 0,
      width: 1,
      height: 320,
    });
    assert.deepEqual(resizeBounds(bounds, { x: 700, y: -240 }, "se", size), {
      x: 100,
      y: 120,
      width: 700,
      height: 1,
    });
  });
});
