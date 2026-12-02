import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  getDisplayLayout,
  getInitialBounds,
  getRestorableSelection,
  containsSelection,
  type DisplayGeometry,
} from "./selection.ts";

const primary: DisplayGeometry = {
  id: 1,
  bounds: { x: 0, y: 0, width: 1440, height: 900 },
  scaleFactor: 2,
  rotation: 0,
};
const secondary: DisplayGeometry = {
  id: 2,
  bounds: { x: -1920, y: 0, width: 1920, height: 1080 },
  scaleFactor: 1,
  rotation: 0,
};
const displays = [primary, secondary];
const selection = {
  displayId: secondary.id,
  bounds: { x: 80, y: 120, width: 640, height: 480 },
};
const saved = { ...selection, layout: getDisplayLayout(displays) };

describe("restoring a selection", () => {
  it("accepts an identical layout independent of display enumeration order", () => {
    assert.deepEqual(
      getRestorableSelection(saved, [secondary, primary]),
      selection
    );
  });

  it("rejects a removed display or changed position, resolution, scale, or rotation", () => {
    assert.equal(getRestorableSelection(saved, [primary]), null);
    assert.equal(getRestorableSelection(saved, [secondary]), null);
    for (const changed of [
      { ...primary, bounds: { ...primary.bounds, x: 20 } },
      { ...primary, bounds: { ...primary.bounds, width: 1280 } },
      { ...primary, scaleFactor: 1 },
      { ...primary, rotation: 90 },
      { ...primary, id: 3 },
    ]) {
      assert.equal(getRestorableSelection(saved, [changed, secondary]), null);
    }
  });

  it("rejects corrupt or out-of-bounds stored selections", () => {
    assert.equal(getRestorableSelection(null, displays), null);
    assert.equal(
      getRestorableSelection({ ...saved, bounds: {} }, displays),
      null
    );
    assert.equal(
      getRestorableSelection(
        { ...saved, bounds: { ...saved.bounds, width: 2000 } },
        displays
      ),
      null
    );
  });
});

it("centers an initial selection that fits landscape and portrait displays", () => {
  for (const size of [primary.bounds, { width: 600, height: 1000 }]) {
    const bounds = getInitialBounds(size);
    assert.ok(containsSelection(size, bounds));
    assert.equal(bounds.x, Math.floor((size.width - bounds.width) / 2));
    assert.equal(bounds.y, Math.floor((size.height - bounds.height) / 2));
  }
});
