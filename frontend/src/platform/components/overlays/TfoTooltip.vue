<script setup lang="ts">
// TfoTooltip — the standard TFO floating tooltip surface for canvas/SVG/DOM hover
// tooltips (node graphs, hex maps, custom charts). Teleported to <body>, positioned
// by client coords. Renders a status-dot + title header, optional subtitle, and a
// label/value rows table — or arbitrary content via the default slot.
//
// For ECharts `tooltip.formatter` tooltips, use the matching HTML factory in
// `@/platform/utils/tfoEChartsTooltip` so both surfaces look identical.
import { computed, ref, watch, nextTick } from "vue";

export interface TfoTooltipRow {
  label: string;
  value: string;
  /** Optional value color (e.g. red for a breached metric). */
  color?: string;
}

interface Props {
  visible: boolean;
  /** Client X / Y (e.clientX / e.clientY). */
  x: number;
  y: number;
  title?: string;
  subtitle?: string;
  /** Status-dot color shown before the title. */
  accentColor?: string;
  rows?: TfoTooltipRow[];
  /** Pixel offset from the cursor. */
  offset?: number;
}
const props = withDefaults(defineProps<Props>(), {
  offset: 16,
  rows: () => [],
});

const tipRef = ref<HTMLElement | null>(null);
// Edge-aware position: default to bottom-right of the cursor, but flip to the
// left / clamp to the top when the box would overflow the viewport, so the
// tooltip is never clipped near a screen edge. Measured after render (teleported
// to <body>, position: fixed).
const pos = ref<{ left: number; top: number }>({ left: -9999, top: -9999 });

async function reposition(): Promise<void> {
  if (!props.visible) return;
  await nextTick();
  const el = tipRef.value;
  if (!el) return;
  const m = 12; // viewport margin
  const w = el.offsetWidth;
  const h = el.offsetHeight;
  let left = props.x + props.offset;
  let top = props.y + props.offset;
  if (left + w > window.innerWidth - m) left = props.x - props.offset - w; // flip left
  if (left < m) left = m;
  if (top + h > window.innerHeight - m) top = props.y - props.offset - h; // flip up
  if (top < m) top = m;
  pos.value = { left, top };
}

watch(
  () => [props.visible, props.x, props.y],
  () => void reposition(),
  { flush: "post", immediate: true },
);

const style = computed(() => ({
  left: `${pos.value.left}px`,
  top: `${pos.value.top}px`,
}));
</script>

<template>
  <Teleport to="body">
    <div
      v-if="visible"
      ref="tipRef"
      class="tfo-tooltip"
      :style="style"
    >
      <div
        v-if="title"
        class="tfo-tooltip-head"
      >
        <span
          v-if="accentColor"
          class="tfo-tooltip-dot"
          :style="{ background: accentColor }"
        />
        <span class="tfo-tooltip-title">{{ title }}</span>
      </div>
      <div
        v-if="subtitle"
        class="tfo-tooltip-sub"
      >
        {{ subtitle }}
      </div>
      <div
        v-if="title"
        class="tfo-chart-tooltip-divider"
      />

      <slot>
        <table
          v-if="rows.length"
          class="tfo-tooltip-table"
        >
          <tbody>
            <tr
              v-for="(row, i) in rows"
              :key="i"
            >
              <td class="tfo-tooltip-label">
                {{ row.label }}
              </td>
              <td
                class="tfo-tooltip-value"
                :style="row.color ? { color: row.color } : undefined"
              >
                {{ row.value }}
              </td>
            </tr>
          </tbody>
        </table>
      </slot>
    </div>
  </Teleport>
</template>

<style scoped src="@/platform/styles/components/_tfo-tooltip.scss"></style>
