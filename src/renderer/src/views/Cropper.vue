<script lang="ts" setup>
import {
  computed,
  onMounted,
  onUnmounted,
  shallowRef,
  useTemplateRef,
} from "vue";
import { useRoute } from "vue-router";
import CapturePalette from "@/components/CapturePalette.vue";
import {
  clamp,
  drawBounds,
  moveBounds,
  resizeBounds,
  type ResizeHandle,
} from "@/utils/selectionGeometry";
import {
  containsSelection,
  type CropperAction,
  type CropperState,
  type Point,
  type Rect,
} from "../../../shared/selection";

type Operation = "draw" | "move" | ResizeHandle;
type Drag = {
  pointerId: number;
  start: Point;
  operation: Operation;
  original: Rect | null;
};

const displayId = Number(useRoute().params.displayId);
const surface = useTemplateRef<HTMLDivElement>("surface");
const state = shallowRef<CropperState | null>(null);
const draft = shallowRef<Rect | null>(null);
const dimensions = () => ({
  width: window.innerWidth,
  height: window.innerHeight,
});
const viewport = shallowRef(dimensions());

let drag: Drag | null = null;
let unsubscribe: (() => void) | undefined;

const handles = [
  { edge: "nw", left: "0%", top: "0%", cursor: "nwse-resize" },
  { edge: "n", left: "50%", top: "0%", cursor: "ns-resize" },
  { edge: "ne", left: "100%", top: "0%", cursor: "nesw-resize" },
  { edge: "e", left: "100%", top: "50%", cursor: "ew-resize" },
  { edge: "se", left: "100%", top: "100%", cursor: "nwse-resize" },
  { edge: "s", left: "50%", top: "100%", cursor: "ns-resize" },
  { edge: "sw", left: "0%", top: "100%", cursor: "nesw-resize" },
  { edge: "w", left: "0%", top: "50%", cursor: "ew-resize" },
] as const;

const isDrawing = computed(() => state.value?.selection === null);
const isEditing = computed(
  () => state.value?.selection?.displayId === displayId
);
const frameStyle = computed(() => {
  const bounds = draft.value;
  return bounds
    ? {
        left: bounds.x + "px",
        top: bounds.y + "px",
        width: bounds.width + "px",
        height: bounds.height + "px",
      }
    : undefined;
});

const mask = computed(() => {
  const { width, height } = viewport.value;
  const bounds = draft.value;
  const outer = "M0 0 H" + width + " V" + height + " H0 Z";
  if (!bounds) return outer;
  return (
    outer +
    " M" +
    bounds.x +
    " " +
    bounds.y +
    " h" +
    bounds.width +
    " v" +
    bounds.height +
    " h" +
    -bounds.width +
    " Z"
  );
});

const palette = computed(() => {
  const bounds = draft.value;
  if (!isEditing.value || !bounds) return null;
  const margin = 8;
  const gap = 16;
  const height = 76;
  const tipHeight = 76;
  const width = Math.min(228, viewport.value.width - margin * 2);
  const bottom = viewport.value.height - margin;
  const below = bounds.y + bounds.height + gap;
  const above = bounds.y - height - gap;
  const useAbove = below + height + tipHeight > bottom && above >= margin;
  const top = clamp(useAbove ? above : below, margin, bottom - height);
  const left = clamp(
    bounds.x + (bounds.width - width) / 2,
    margin,
    viewport.value.width - margin - width
  );
  return {
    style: {
      left: left + "px",
      top: top + "px",
      width: width + "px",
      height: height + "px",
    },
    tooltipAbove:
      top + height + tipHeight > bottom && top >= margin + tipHeight,
    chipInside: useAbove || bounds.y < 36,
  };
});

function send(type: CropperAction["type"]) {
  if (!state.value) return;
  const { revision } = state.value;
  if (type === "select" || type === "confirm") {
    if (containsSelection(viewport.value, draft.value)) {
      window.cropper.send({ type, revision, bounds: draft.value });
    }
  } else {
    window.cropper.send({ type, revision });
  }
}

function point(event: PointerEvent): Point {
  return {
    x: clamp(Math.round(event.clientX), 0, viewport.value.width),
    y: clamp(Math.round(event.clientY), 0, viewport.value.height),
  };
}

function startDrag(event: PointerEvent, operation: Operation) {
  if (event.button !== 0 || drag || !surface.value) return;
  const start = point(event);
  drag = {
    pointerId: event.pointerId,
    start,
    operation,
    original: draft.value,
  };
  if (operation === "draw") draft.value = drawBounds(start, start);
  surface.value.setPointerCapture(event.pointerId);
}

function onSurfaceDown(event: PointerEvent) {
  if (event.button !== 0) return;
  if (isDrawing.value) startDrag(event, "draw");
  else if (!isEditing.value && state.value) send("activate");
}

function onMove(event: PointerEvent) {
  if (!drag || event.pointerId !== drag.pointerId) return;
  const current = point(event);
  const delta = { x: current.x - drag.start.x, y: current.y - drag.start.y };
  if (drag.operation === "draw") {
    draft.value = drawBounds(drag.start, current);
  } else if (drag.original) {
    draft.value =
      drag.operation === "move"
        ? moveBounds(drag.original, delta, viewport.value)
        : resizeBounds(drag.original, delta, drag.operation, viewport.value);
  }
}

function finishDrag(event: PointerEvent) {
  if (!drag || event.pointerId !== drag.pointerId) return;
  onMove(event);
  const { operation } = drag;
  drag = null;
  if (operation === "draw") {
    if (containsSelection(viewport.value, draft.value)) send("select");
    else draft.value = null;
  }
}

function cancelDrag(event: PointerEvent) {
  if (!drag || event.pointerId !== drag.pointerId) return;
  draft.value = drag.original;
  drag = null;
}

const arrowMovement: Record<string, Point> = {
  ArrowUp: { x: 0, y: -1 },
  ArrowRight: { x: 1, y: 0 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
};

function adjustSelection(event: KeyboardEvent) {
  const delta = arrowMovement[event.key];
  if (!draft.value || !delta) return;
  event.preventDefault();
  draft.value = event.shiftKey
    ? resizeBounds(draft.value, delta, "se", viewport.value)
    : moveBounds(draft.value, delta, viewport.value);
}

function onKeyDown(event: KeyboardEvent) {
  if (event.key === "Escape") {
    event.preventDefault();
    send("cancel");
  }
}

function onResize() {
  viewport.value = dimensions();
}

onMounted(() => {
  unsubscribe = window.cropper.onState((next) => {
    drag = null;
    state.value = next;
    draft.value =
      next.selection?.displayId === displayId ? next.selection.bounds : null;
  });
  window.addEventListener("resize", onResize);
  window.addEventListener("keydown", onKeyDown);
  window.cropper.ready();
});

onUnmounted(() => {
  unsubscribe?.();
  window.removeEventListener("resize", onResize);
  window.removeEventListener("keydown", onKeyDown);
});
</script>

<template>
  <div
    ref="surface"
    class="surface"
    :class="{ 'is-drawing': isDrawing }"
    @pointerdown="onSurfaceDown"
    @pointermove="onMove"
    @pointerup="finishDrag"
    @pointercancel="cancelDrag"
    @lostpointercapture="cancelDrag"
  >
    <svg class="shade" aria-hidden="true">
      <path :d="mask" fill-rule="evenodd" />
    </svg>
    <div
      v-if="draft && (isEditing || (draft.width && draft.height))"
      class="selection"
      :class="{ 'is-editable': isEditing }"
      :style="frameStyle"
      :tabindex="isEditing ? 0 : undefined"
      role="group"
      aria-label="選択範囲。矢印キーで移動、Shift キーと矢印キーでサイズを調整"
      @pointerdown.stop="isEditing && startDrag($event, 'move')"
      @keydown="isEditing && adjustSelection($event)"
    >
      <span
        v-if="isEditing"
        class="size"
        :class="{ 'is-inside': palette?.chipInside }"
      >
        {{ draft.width }} × {{ draft.height }}
      </span>
      <template v-if="isEditing">
        <span
          v-for="{ edge, ...style } in handles"
          :key="edge"
          :data-handle="edge"
          class="handle"
          :style="style"
          aria-hidden="true"
          @pointerdown.stop="startDrag($event, edge)"
        />
      </template>
    </div>
    <CapturePalette
      v-if="palette && state"
      :style="palette.style"
      :tooltip-above="palette.tooltipAbove"
      :can-restore="state.canRestore"
      @action="send"
    />
  </div>
</template>

<style scoped>
.surface {
  position: fixed;
  inset: 0;
  overflow: hidden;
  touch-action: none;
}
.surface.is-drawing {
  cursor: crosshair;
}
.shade {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  fill: rgb(0 10 18 / 49%);
  pointer-events: none;
}
.selection {
  position: absolute;
  outline: 2px solid oklch(0.9 0.12 175);
  box-shadow: 0 0 0 3px oklch(0.25 0.04 191 / 65%);
  pointer-events: none;
}
.selection.is-editable {
  cursor: move;
  pointer-events: auto;
}
.selection:focus-visible {
  outline: 3px solid white;
}
.size {
  position: absolute;
  bottom: calc(100% + 12px);
  left: 50%;
  padding: 4px 12px;
  border-radius: 8px;
  background: oklch(0.23 0.016 228 / 94%);
  color: white;
  font-size: 13px;
  line-height: 1.4;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  transform: translateX(-50%);
  pointer-events: none;
}
.size.is-inside {
  top: 12px;
  bottom: auto;
}
.handle {
  position: absolute;
  display: grid;
  width: 24px;
  height: 24px;
  place-items: center;
  transform: translate(-50%, -50%);
}
.handle::after {
  width: 8px;
  height: 8px;
  border: 1px solid oklch(0.56 0.13 178);
  border-radius: 2px;
  background: white;
  content: "";
}
</style>
