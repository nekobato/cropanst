<script setup lang="ts">
import { Icon } from "@iconify/vue";

type Action = "new" | "restore" | "confirm";

defineProps<{ canRestore: boolean; tooltipAbove: boolean }>();
const emit = defineEmits<{ action: [action: Action] }>();

function glyph(path: string) {
  return {
    width: 24,
    height: 24,
    body:
      '<path d="' +
      path +
      '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  };
}

const actions = [
  {
    type: "new",
    label: "新規範囲",
    description: "ドラッグで範囲を指定",
    icon: glyph("M7 3v12a2 2 0 0 0 2 2h12M3 7h12a2 2 0 0 1 2 2v12"),
  },
  {
    type: "restore",
    label: "前回の範囲",
    description: "保存した範囲を復元",
    icon: glyph("M3 5v5h5M3.6 10a8.7 8.7 0 1 1 .7 5.7M12 7.5V12l3 2"),
  },
  {
    type: "confirm",
    label: "共有用ウィンドウを開く",
    description: "選択範囲を別ウィンドウに表示",
    icon: glyph(
      "M12 19H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6M3 9h18M18 14v7m-3.5-3.5h7"
    ),
  },
] as const;
</script>

<template>
  <div
    class="palette"
    :class="{ 'is-tooltip-above': tooltipAbove }"
    role="group"
    aria-label="範囲選択"
    @pointerdown.stop
  >
    <div v-for="action in actions" :key="action.type" class="action">
      <button
        class="button"
        :class="{ 'type-primary': action.type === 'confirm' }"
        type="button"
        :aria-label="action.label"
        :aria-describedby="'description-' + action.type"
        :aria-disabled="action.type === 'restore' && !canRestore"
        @click="
          (action.type !== 'restore' || canRestore) &&
          emit('action', action.type)
        "
      >
        <Icon :icon="action.icon" class="icon" aria-hidden="true" />
      </button>
      <div class="tip" role="tooltip">
        <div class="tip-content">
          <strong aria-hidden="true">{{ action.label }}</strong>
          <span :id="'description-' + action.type">
            {{
              action.type === "restore" && !canRestore
                ? "この画面構成で復元できる範囲がありません"
                : action.description
            }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.palette {
  position: absolute;
  z-index: 2;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  align-items: center;
  gap: clamp(8px, 4vw, 16px);
  padding: 8px 12px;
  border: 1px solid oklch(0.89 0.015 230);
  border-radius: 20px;
  background: oklch(0.96 0.012 230);
  box-shadow: 0 6px 18px rgb(0 0 0 / 26%);
  color: oklch(0.27 0.018 228);
}

.action {
  --tip-x: 18%;
}

.action:nth-child(2) {
  --tip-x: 50%;
}

.action:last-child {
  --tip-x: 82%;
}

.button {
  display: grid;
  width: 100%;
  height: 56px;
  place-items: center;
  border-radius: 12px;
  color: inherit;
  cursor: pointer;
}

.button:hover {
  background: oklch(0.9 0.018 230);
}

.button:focus-visible {
  outline: 2px solid oklch(0.46 0.08 214);
  outline-offset: 2px;
}

.button[aria-disabled="true"] {
  color: oklch(0.55 0.025 230);
  cursor: default;
}

.button.type-primary {
  background: oklch(0.36 0.075 213);
  color: white;
}

.button.type-primary:hover {
  background: oklch(0.45 0.08 213);
}

.icon {
  width: min(32px, 100%);
  height: 32px;
}

.tip {
  --tip-bg: oklch(0.23 0.016 228);
  position: absolute;
  inset: 100% 0 auto;
  padding-top: 8px;
  visibility: hidden;
  opacity: 0;
  pointer-events: none;
  scale: 0.98;
  transform-origin: var(--tip-x) top;
  transition:
    opacity 50ms ease-out,
    scale 50ms ease-out,
    visibility 50ms;
}

.tip::before {
  position: absolute;
  top: 4px;
  left: var(--tip-x);
  width: 8px;
  height: 8px;
  background: var(--tip-bg);
  content: "";
  transform: translateX(-50%) rotate(45deg);
}

.tip-content {
  display: grid;
  justify-items: center;
  gap: 2px;
  padding: 8px 12px;
  border-radius: 8px;
  background: var(--tip-bg);
  color: white;
  text-align: center;
  font-size: 13px;
  line-height: 1.4;
}

.tip-content strong {
  font-size: 14px;
  font-weight: 700;
}

.palette.is-tooltip-above .tip {
  inset: auto 0 100%;
  padding: 0 0 8px;
  transform-origin: var(--tip-x) bottom;
}

.palette.is-tooltip-above .tip::before {
  top: auto;
  bottom: 4px;
}

.action:hover .tip,
.palette:not(:has(.action:hover)) .action:has(:focus-visible) .tip {
  visibility: visible;
  opacity: 1;
  pointer-events: auto;
  scale: 1;
  transition:
    opacity 150ms ease-out 160ms,
    scale 150ms ease-out 160ms,
    visibility 160ms;
}

@media (prefers-reduced-motion: reduce) {
  .palette .action .tip {
    transition: none;
  }
}
</style>
