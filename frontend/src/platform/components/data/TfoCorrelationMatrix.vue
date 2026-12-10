<script setup lang="ts">
/**
 * TfoCorrelationMatrix — a cross-signal Pearson correlation heatmap.
 *
 * Renders an N×N grid of correlation cells (−1 blue → 0 neutral → +1 red) with
 * row/column headers coloured by signal source. Clicking a row header (or a
 * diagonal cell) selects that signal as the correlation primary. Uncomputable
 * correlations render muted "—" (never a fabricated number).
 *
 * Pure presentation: all math is done by the caller (correlationEngine).
 */
import { computed } from "vue";

export interface CorrelationMatrixSignal {
  key: string;
  label: string;
  source: string;
  unit?: string;
}

export interface CorrelationMatrixCell {
  a: string;
  b: string;
  r: number | null;
  n: number;
}

const props = withDefaults(
  defineProps<{
    signals: CorrelationMatrixSignal[];
    cells: CorrelationMatrixCell[];
    primaryKey?: string | null;
    /** Map of signal source → colour (dot + header accent). */
    sourceColors?: Record<string, string>;
  }>(),
  {
    primaryKey: null,
    sourceColors: () => ({
      traces: "#8b5cf6",
      logs: "#f59e0b",
      network: "#06b6d4",
      infra: "#22c55e",
      agent: "#ec4899",
    }),
  },
);

const emit = defineEmits<{ "select-primary": [key: string] }>();

const cellIndex = computed(() => {
  const map = new Map<string, CorrelationMatrixCell>();
  for (const c of props.cells) map.set(`${c.a}|${c.b}`, c);
  return map;
});

function cellFor(a: string, b: string): CorrelationMatrixCell | undefined {
  return cellIndex.value.get(`${a}|${b}`);
}

const gridStyle = computed(() => ({
  gridTemplateColumns: `128px repeat(${props.signals.length}, minmax(46px, 1fr))`,
}));

function sourceColor(source: string): string {
  return props.sourceColors[source] ?? "#94a3b8";
}

// Diverging blue↔red fill from r ∈ [-1, 1]. Null → transparent (muted class).
function fillFor(r: number | null): string {
  if (r === null) return "transparent";
  const t = Math.max(-1, Math.min(1, r));
  if (t >= 0) {
    // 0 → light slate, +1 → strong red.
    const a = 0.12 + t * 0.78;
    return `rgba(220, 38, 38, ${a.toFixed(3)})`;
  }
  const a = 0.12 + Math.abs(t) * 0.78;
  return `rgba(37, 99, 235, ${a.toFixed(3)})`;
}

function textColor(r: number | null): string {
  if (r === null) return "rgba(148,163,184,0.75)";
  return Math.abs(r) >= 0.55 ? "#ffffff" : "#0f172a";
}

function fmt(r: number | null): string {
  return r === null ? "—" : r.toFixed(2);
}

function shortLabel(label: string): string {
  return label.length > 14 ? `${label.slice(0, 13)}…` : label;
}
</script>

<template>
  <div class="tfo-corr-matrix">
    <div
      class="tfo-corr-matrix__grid"
      :style="gridStyle"
    >
      <!-- Header row: empty corner + column heads -->
      <div class="tfo-corr-matrix__corner" />
      <div
        v-for="col in signals"
        :key="`col-${col.key}`"
        class="tfo-corr-matrix__colhead"
        :style="{ color: sourceColor(col.source) }"
        :title="`${col.label}${col.unit ? ' (' + col.unit + ')' : ''}`"
      >
        {{ shortLabel(col.label) }}
      </div>

      <!-- Body rows -->
      <template
        v-for="row in signals"
        :key="`row-${row.key}`"
      >
        <div
          class="tfo-corr-matrix__rowhead tfo-corr-matrix__cell--clickable"
          :class="{ 'tfo-corr-matrix__cell--primary': row.key === primaryKey }"
          :title="`${row.label}${row.unit ? ' (' + row.unit + ')' : ''}`"
          @click="emit('select-primary', row.key)"
        >
          <span
            class="tfo-corr-matrix__dot"
            :style="{ background: sourceColor(row.source) }"
          />
          {{ shortLabel(row.label) }}
        </div>

        <div
          v-for="col in signals"
          :key="`cell-${row.key}-${col.key}`"
          class="tfo-corr-matrix__cell"
          :class="{
            'tfo-corr-matrix__cell--muted': cellFor(row.key, col.key)?.r == null && row.key !== col.key,
            'tfo-corr-matrix__cell--diagonal': row.key === col.key,
          }"
          :style="
            row.key === col.key
              ? { color: 'rgba(148,163,184,0.95)' }
              : {
                background: fillFor(cellFor(row.key, col.key)?.r ?? null),
                color: textColor(cellFor(row.key, col.key)?.r ?? null),
              }
          "
          :title="
            row.key === col.key
              ? row.label
              : `${row.label} ↔ ${col.label}: r=${fmt(cellFor(row.key, col.key)?.r ?? null)} (n=${cellFor(row.key, col.key)?.n ?? 0})`
          "
        >
          {{ row.key === col.key ? "1.00" : fmt(cellFor(row.key, col.key)?.r ?? null) }}
        </div>
      </template>
    </div>

    <div class="tfo-corr-matrix__legend">
      <span>−1</span>
      <div>
        <div class="tfo-corr-matrix__legend-bar" />
      </div>
      <span>+1</span>
      <slot name="legend-extra" />
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/platform/styles/components/_tfo-correlation-matrix.scss"></style>
