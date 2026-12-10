<script setup lang="ts">
// TfoStatCardClassic — themeable KPI tile. ONE component, many looks:
//   • theme  — layout: default | classic (current look) + 10 named designs
//              (header-bar, overline, icon-tile, glass, spectrum-edge,
//               telemetry-hud, gradient-header, minimal-framed, status-rail,
//               hero-number). Falls back to the app-wide config theme.
//   • graph  — background graph: none (PLAIN) | line | bar | donut. Falls back
//              to the app-wide feature flag (default: none/plain).
//   • tone   — colour: explicit `tone`, or resolved from status | severity |
//              priority | logLevel; drives rail, tile, badge, dot, pill, graph.
// Each theme's chrome lives in its own SCSS file (styles/.../stat-card-classic).
import { computed } from "vue";
import {
  formatStatValue,
  formatNumber,
  formatBytes,
  formatDuration,
  formatPercent,
} from "@/utils/format";
import {
  useStatCardTheme,
  useStatCardGraph,
  graphForFeature,
  PLAIN_STAT_CARD_THEMES,
  type StatCardTheme,
  type StatCardGraph,
} from "./statCardTheme";
import {
  resolveTone,
  type StatusKey,
  type SeverityKey,
  type PriorityKey,
  type LogLevelKey,
  type PaletteKey,
} from "./statCardTone";
import { sparkline, barRects } from "./statCardGraph";

type Accent = "default" | "primary" | "success" | "warning" | "error" | "info";
type ValueFormat = "compact" | "number" | "bytes" | "ms" | "percent" | "none";

interface Props {
  label?: string;
  /** Alias for label — accepted for backward-compat with generated views. */
  title?: string;
  value: string | number;
  icon?: string;
  accent?: Accent;
  size?: "default" | "small" | "tiny";
  delta?: { value: string | number; direction: "up" | "down" | "flat" };
  deltaLabel?: string;
  valueColor?: string;
  format?: ValueFormat;
  /**
   * Unit suffix rendered as a separate muted token after the value (e.g.
   * "req/s", "msg/s", "conn", "ops"). Skipped when `format` already embeds a
   * unit (percent/bytes/ms) or when the value already ends with it, so a
   * registry panel that maps unit→format never double-prints ("45% %").
   */
  unit?: string;
  // ── theming ──
  /** Layout theme; omitted → app-wide config theme. */
  theme?: StatCardTheme;
  /** Background graph; omitted → feature-mapped graph, else app-wide flag. */
  graph?: StatCardGraph;
  /**
   * Product-area slug (e.g. "logs", "ai", "audit", "metrics"). When set and no
   * explicit `graph` is given, the background graph is chosen per feature
   * (logs/ai/audit → bar, metrics/traces → line, usage → donut, …).
   */
  feature?: string;
  graphData?: number[];
  graphPercent?: number;
  // ── colour (tone) ──
  tone?: string;
  status?: StatusKey;
  severity?: SeverityKey;
  priority?: PriorityKey;
  logLevel?: LogLevelKey;
  /** Named general-purpose palette tone — chrome only, never recolours value. */
  color?: PaletteKey;
  /** Explicit badge text; omitted → derived from status/severity/priority/logLevel. */
  badge?: string;
  /** Show the info (ⓘ) affordance in the label. */
  info?: boolean;
  /** Click-hint text (e.g. "View details"). */
  hint?: string;
}
const props = withDefaults(defineProps<Props>(), {
  accent: "default",
  size: "default",
  label: "",
});

const globalTheme = useStatCardTheme();
const globalGraph = useStatCardGraph();

const theme = computed<StatCardTheme>(() => props.theme ?? globalTheme.value);
// Graph precedence: explicit prop → feature-mapped → app-wide flag. The plain
// themes (default/classic) are ALWAYS plain — they never show a background.
const graph = computed<StatCardGraph>(() => {
  if (PLAIN_STAT_CARD_THEMES.includes(theme.value)) return "none";
  return props.graph ?? graphForFeature(props.feature) ?? globalGraph.value;
});

const resolvedLabel = computed(() => props.label || props.title || "");

const toneResult = computed(() =>
  resolveTone({
    tone: props.tone,
    status: props.status,
    severity: props.severity,
    priority: props.priority,
    logLevel: props.logLevel,
    color: props.color,
  }),
);
const resolvedBadge = computed(() => props.badge ?? toneResult.value.badge ?? "");

// ── value formatting (unchanged from the primary TfoStatCard) ──
function fmt(n: number): string {
  switch (props.format) {
    case "none": return String(n);
    case "number": return formatNumber(n);
    case "bytes": return formatBytes(n);
    case "ms": return formatDuration(n);
    case "percent": return formatPercent(n);
    // "compact" + unset → the global human-readable stat formatter (≤3 decimals,
    // k/M/B/T compaction, scientific for tiny/huge magnitudes). Single knob.
    default: return formatStatValue(n);
  }
}
const displayValue = computed(() => {
  const v = props.value;
  if (typeof v === "number") return fmt(v);
  if (props.format === "none") return v;
  const trimmed = v.trim();
  if (/^-?\d+(\.\d+)?$/.test(trimmed) || /^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(trimmed)) {
    const n = Number(trimmed.replace(/,/g, ""));
    if (Number.isFinite(n)) return fmt(n);
  }
  return v;
});

// Unit suffix: only when it carries extra info the formatted value doesn't
// already show. percent/bytes/ms formats embed their own unit, and a string
// value may already end with the unit — skip in both cases to avoid doubling.
const UNIT_EMBEDDING_FORMATS = new Set<ValueFormat>(["percent", "bytes", "ms"]);
const showUnit = computed(() => {
  const u = props.unit?.trim();
  if (!u) return false;
  if (props.format && UNIT_EMBEDDING_FORMATS.has(props.format)) return false;
  return !displayValue.value.trim().endsWith(u);
});

const rootClass = computed(() => {
  const classes: string[] = [`is-theme-${theme.value}`];
  if (props.accent !== "default") classes.push(`is-${props.accent}`);
  // `has-tone` recolours the big value — only for semantic/explicit tones that
  // are legible; the generic palette (`chromeOnly`) tints chrome but NOT value.
  if (toneResult.value.color && !toneResult.value.chromeOnly) classes.push("has-tone");
  if (toneResult.value.color && toneResult.value.chromeOnly) classes.push("has-chrome-tone");
  if (props.size === "small" || props.size === "tiny") classes.push("is-small");
  return classes;
});
const rootStyle = computed(() =>
  toneResult.value.color ? { "--c": toneResult.value.color } : undefined,
);

// ── delta (never "-0%"/"+0%") ──
const safeDeltaValue = computed(() => {
  if (!props.delta) return "";
  const raw = String(props.delta.value);
  const m = raw.match(/^([+-]?)(\d+(?:\.\d+)?)(.*)$/);
  if (!m) return raw;
  const [, sign, numStr, suffix] = m;
  const num = parseFloat(numStr ?? "0");
  if (num === 0) {
    const safeSign = props.delta.direction === "down" ? "-" : "+";
    return `${safeSign}0.01${suffix || "%"}`;
  }
  if (sign) return raw;
  return `${props.delta.direction === "down" ? "-" : "+"}${num}${suffix || "%"}`;
});
const deltaClass = computed(() => (props.delta ? `is-${props.delta.direction}` : ""));
const deltaIcon = computed(() => {
  if (!props.delta) return "";
  if (props.delta.direction === "up") return "carbon:arrow-up";
  if (props.delta.direction === "down") return "carbon:arrow-down";
  return "carbon:subtract";
});

const valueStyle = computed(() => (props.valueColor ? { color: props.valueColor } : undefined));

// ── background graph geometry ──
const spark = computed(() => sparkline(props.graphData));
const bars = computed(() => barRects(props.graphData));
const donutPercent = computed(() => props.graphPercent ?? 0);
</script>

<template>
  <div class="tfo-stat-classic" :class="rootClass" :style="rootStyle">
    <!-- background graph -->
    <svg
      v-if="graph === 'line'"
      class="tfo-stat-classic__bg"
      viewBox="0 0 100 40"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path :d="spark.area" class="tfo-stat-classic__bg-area" />
      <polyline :points="spark.line" class="tfo-stat-classic__bg-line" />
    </svg>
    <svg
      v-else-if="graph === 'bar'"
      class="tfo-stat-classic__bg"
      viewBox="0 0 100 40"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <rect
        v-for="(b, i) in bars"
        :key="i"
        class="tfo-stat-classic__bg-bar"
        :x="b.x"
        :y="b.y"
        :width="b.width"
        :height="b.height"
        rx="1.2"
      />
    </svg>
    <template v-else-if="graph === 'donut'">
      <span class="tfo-stat-classic__bg tfo-stat-classic__bg--donut" aria-hidden="true">
        <span class="tfo-stat-classic__ring" :style="{ '--p': donutPercent }" />
      </span>
      <span class="tfo-stat-classic__dval">{{ donutPercent }}%</span>
    </template>

    <!-- HUD brackets -->
    <template v-if="theme === 'telemetry-hud'">
      <span class="tfo-stat-classic__bk is-b3" />
      <span class="tfo-stat-classic__bk is-b4" />
    </template>

    <div class="tfo-stat-classic__inner">
      <div class="tfo-stat-classic__label">
        <span v-if="theme === 'status-rail'" class="tfo-stat-classic__dot" />
        <span v-if="icon" class="tfo-stat-classic__tile">
          <TfoIcon :icon="icon" :size="14" />
        </span>
        <span class="tfo-stat-classic__labeltext">{{ resolvedLabel }}</span>
        <TfoIcon v-if="info" class="tfo-stat-classic__info" icon="carbon:information" :size="14" />
        <span v-if="resolvedBadge" class="tfo-stat-classic__badge">
          <span class="tfo-stat-classic__badgedot" />{{ resolvedBadge }}
        </span>
      </div>

      <div class="tfo-stat-classic__value" :style="valueStyle">
        {{ displayValue }}<span v-if="showUnit" class="tfo-stat-classic__unit">{{ unit }}</span>
      </div>

      <div v-if="delta" class="tfo-stat-classic__delta" :class="deltaClass">
        <TfoIcon :icon="deltaIcon" :size="12" />
        <span>{{ safeDeltaValue }}</span>
        <span v-if="deltaLabel" class="tfo-stat-classic__delta-label">{{ deltaLabel }}</span>
      </div>

      <div v-if="hint" class="tfo-stat-classic__foot">
        <span class="tfo-stat-classic__hint">
          <TfoIcon icon="carbon:cursor-1" :size="12" />{{ hint }}
        </span>
      </div>

      <div v-if="$slots.spark" class="tfo-stat-classic__spark">
        <slot name="spark" />
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/platform/styles/components/stat-card-classic/index.scss"></style>
