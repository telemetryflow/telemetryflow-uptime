<script setup lang="ts">
// Datadog-style honeycomb host map. Each host is a large rounded-corner, pointy-top
// hexagon filled by a 0–100 metric value (green→amber→red) with a status ring and
// the host NAME + ID rendered inside. Hovering reveals a rich, elegant tooltip:
// status badge, per-resource mini bars (CPU / Memory / Disk, selected one
// highlighted) and a host metadata block (provider, region, OS, IP, uptime, …).
// Layout is a self-packing honeycomb scaled to the container via a computed viewBox.
import { computed, ref } from "vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoTooltip from "@/platform/components/overlays/TfoTooltip.vue";

export interface HexHostMetric {
  label: string;
  value: string;
  /** Optional value color (e.g. green for "running", red for "stopped"). */
  color?: string;
}

/** A resource bar rendered in the tooltip (CPU / Memory / Disk). */
export interface HexHostBar {
  label: string;
  /** 0–100 fill width. */
  percent: number;
  /** Display text; defaults to `${percent}%`. */
  value?: string;
}

/** A host metadata row rendered under the tooltip bars. */
export interface HexHostMeta {
  label: string;
  value: string;
  /** Optional carbon icon name (e.g. "carbon:cloud"). */
  icon?: string;
}

export interface HexHost {
  id: string;
  name: string;
  /** Semantic status → ring color + tooltip badge. */
  status: "healthy" | "degraded" | "down" | "unknown";
  /** 0–100 value that drives the fill color (the selected metric). */
  value: number;
  /** Parent grouping dimension (namespace / region / cluster) used to build the
   *  hierarchy for the Sunburst / Treemap alternate views. Honeycomb ignores it. */
  group?: string;
  /** Short caption under the hover title (e.g. provider / region). */
  subtitle?: string;
  /** Localized status text for the tooltip badge (falls back to `status`). */
  statusLabel?: string;
  /** Resource bars rendered in the tooltip (CPU / Memory / Disk). */
  bars?: HexHostBar[];
  /** Host metadata rows rendered under the tooltip bars. */
  meta?: HexHostMeta[];
  /** Legacy label/value rows — fallback tooltip body when `bars` is absent. */
  metrics?: HexHostMetric[];
}

interface Props {
  hosts: HexHost[];
  metricLabel?: string;
  loading?: boolean;
  /** Hexagon radius in SVG units (≈ px in grid mode). */
  radius?: number;
  /** Cap the number of columns (hexes wrap into rows of ≤ maxCols). */
  maxCols?: number;
  /** Render hexagons at their natural pixel size (no stretch-to-fill) inside a
   *  dashed grid — keeps hexes proper-sized regardless of host count. */
  gridMode?: boolean;
}
const props = withDefaults(defineProps<Props>(), {
  metricLabel: "Usage",
  loading: false,
  radius: 58,
  maxCols: 0,
  gridMode: false,
});

const emit = defineEmits<{ "host-click": [id: string] }>();

// Each cell is a light-grey rounded "socket" outline (at SOCKET_SCALE of the
// pitch radius) with the colored metric hexagon inset inside it (FILL_SCALE).
// The socket + inset give every cell a clean separating channel so the offset
// rows read as a tidy honeycomb grid instead of a dense, "leaning" slab — this
// is the reference Host-Statistics look (thin outline + gap between fills).
// HEX_GAP = 0 keeps the EXACT pointy-top tessellation pitch (√3·r × 1.5·r with a
// half-row offset) so the grey sockets pack into a continuous honeycomb comb with
// no wasted channel; any gap >0 pushes every cell apart and reads as "renggang".
const HEX_GAP = 0; // zero pitch gap → true tessellation (densest, still no overlap)
const SOCKET_SCALE = 1.0; // grey outline radius = pitch radius → outlines share walls (continuous comb border)
const FILL_SCALE = 0.86; // colored fill radius ÷ pitch radius (thin, even grey channel between fills)
const SQRT3 = Math.sqrt(3);

// Columns: an explicit cap (grid mode) wins; otherwise keep roughly landscape.
const cols = computed(() => {
  const n = Math.max(props.hosts.length, 1);
  if (props.maxCols && props.maxCols > 0) return Math.max(1, Math.min(props.maxCols, n));
  return Math.max(1, Math.ceil(Math.sqrt(n * 1.7)));
});

const r = computed(() => props.radius); // pitch radius (layout spacing)
const rFill = computed(() => props.radius * FILL_SCALE); // colored fill radius
const rSocket = computed(() => props.radius * SOCKET_SCALE); // grey outline radius
const hexW = computed(() => SQRT3 * r.value + HEX_GAP); // horizontal spacing
const rowH = computed(() => 1.5 * r.value + HEX_GAP); // vertical spacing

// Label typography + visibility adapt DYNAMICALLY to the hexagon radius so ONE
// shared honeycomb design renders cleanly at ANY size instead of overflowing
// small cells: big cells (host/agent map) show name + ID, medium cells show the
// name only, and small cells (e.g. the Metric Detail "Applied Resources" mini)
// render colour-only — the rich hover tooltip carries the detail in every case.
const LABEL_NAME_MIN_R = 30; // below this the name cannot fit → colour-only
const LABEL_ID_MIN_R = 46; // the 2nd (ID) line only once the cell is comfortably big
const showName = computed(() => r.value >= LABEL_NAME_MIN_R);
const showId = computed(() => r.value >= LABEL_ID_MIN_R);
// Fonts + inner text width are sized to the COLORED fill (inset), not the pitch,
// so labels always fit inside the smaller filled hexagon.
const nameFont = computed(() => Math.max(8.5, rFill.value * 0.3));
const idFont = computed(() => Math.max(7, rFill.value * 0.23));
const innerWidth = computed(() => SQRT3 * rFill.value * 0.9);

interface PlacedHex {
  host: HexHost;
  cx: number;
  cy: number;
  /** Colored metric fill geometry (inset). */
  path: string;
  /** Light-grey outer outline geometry (the cell "socket"). */
  socketPath: string;
  fill: string;
  ring: string;
  name: string;
  id: string;
}

function fillFor(value: number, status: string): string {
  if (status === "down") return "var(--tfo-hex-down, #4b5563)";
  if (value >= 85) return "#ef4444";
  if (value >= 70) return "#f97316";
  if (value >= 50) return "#f59e0b";
  if (value >= 25) return "#22c55e";
  return "#16a34a";
}

function ringFor(status: string): string {
  switch (status) {
    case "healthy": return "var(--tfo-status-healthy, #22c55e)";
    case "degraded": return "var(--tfo-status-degraded, #f59e0b)";
    case "down": return "var(--tfo-status-down, #ef4444)";
    default: return "var(--tfo-border, #64748b)";
  }
}

// ── Rounded-corner, pointy-top hexagon path ──────────────────────────────────
// Each vertex is trimmed by `corner` along its two edges and bridged with a
// quadratic curve through the vertex, giving the soft reference look.
function hexVertices(cx: number, cy: number, radius: number): { x: number; y: number }[] {
  const v: { x: number; y: number }[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 180) * (60 * i - 90); // pointy-top
    v.push({ x: cx + radius * Math.cos(a), y: cy + radius * Math.sin(a) });
  }
  return v;
}

function roundedHexPath(cx: number, cy: number, radius: number): string {
  const corner = radius * 0.2;
  const v = hexVertices(cx, cy, radius);
  const toward = (
    from: { x: number; y: number },
    to: { x: number; y: number },
    d: number,
  ) => {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const len = Math.hypot(dx, dy) || 1;
    return { x: from.x + (dx / len) * d, y: from.y + (dy / len) * d };
  };
  let d = "";
  for (let i = 0; i < 6; i++) {
    const cur = v[i];
    const prev = v[(i + 5) % 6];
    const next = v[(i + 1) % 6];
    const a = toward(cur, prev, corner);
    const b = toward(cur, next, corner);
    d += i === 0 ? `M ${a.x.toFixed(2)},${a.y.toFixed(2)}` : ` L ${a.x.toFixed(2)},${a.y.toFixed(2)}`;
    d += ` Q ${cur.x.toFixed(2)},${cur.y.toFixed(2)} ${b.x.toFixed(2)},${b.y.toFixed(2)}`;
  }
  return `${d} Z`;
}

// Truncate a label to the hexagon's inner width (SVG text does not ellipsize).
function fitText(text: string, font: number): string {
  const max = Math.max(3, Math.floor(innerWidth.value / (font * 0.58)));
  if (text.length <= max) return text;
  return `${text.slice(0, Math.max(1, max - 1))}…`;
}

const placed = computed<PlacedHex[]>(() => {
  const out: PlacedHex[] = [];
  props.hosts.forEach((host, i) => {
    const rowi = Math.floor(i / cols.value);
    const coli = i % cols.value;
    const cx = coli * hexW.value + (rowi % 2) * (hexW.value / 2) + hexW.value / 2;
    const cy = rowi * rowH.value + r.value + HEX_GAP;
    const hasId = showId.value && !!host.id && host.id !== host.name;
    out.push({
      host,
      cx,
      cy,
      path: roundedHexPath(cx, cy, rFill.value),
      socketPath: roundedHexPath(cx, cy, rSocket.value),
      fill: fillFor(host.value, host.status),
      ring: ringFor(host.status),
      name: showName.value ? fitText(host.name, nameFont.value) : "",
      id: hasId ? fitText(host.id, idFont.value) : "",
    });
  });
  return out;
});

const dims = computed(() => {
  if (placed.value.length === 0) return { w: 100, h: 100 };
  const rows = Math.ceil(props.hosts.length / cols.value);
  const w = cols.value * hexW.value + hexW.value / 2 + HEX_GAP;
  const h = rows * rowH.value + r.value + HEX_GAP * 2;
  return { w: Math.round(w), h: Math.round(h) };
});
const viewBox = computed(() => `0 0 ${dims.value.w} ${dims.value.h}`);

// ── Hover tooltip ───────────────────────────────────────────────────────────
const hovered = ref<HexHost | null>(null);
const tipPos = ref({ x: 0, y: 0 });

function onEnter(host: HexHost, e: MouseEvent) {
  hovered.value = host;
  tipPos.value = { x: e.clientX, y: e.clientY };
}
function onMove(e: MouseEvent) {
  if (hovered.value) tipPos.value = { x: e.clientX, y: e.clientY };
}
function onLeave() {
  hovered.value = null;
}

const legendStops = [
  { color: "#16a34a", label: "0" },
  { color: "#22c55e", label: "25" },
  { color: "#f59e0b", label: "50" },
  { color: "#f97316", label: "70" },
  { color: "#ef4444", label: "85+" },
];

// Rich-tooltip view-model for the hovered host.
const tipBars = computed<HexHostBar[]>(() => hovered.value?.bars ?? []);
const tipMeta = computed<HexHostMeta[]>(() => hovered.value?.meta ?? []);
const hasRich = computed(() => tipBars.value.length > 0 || tipMeta.value.length > 0);
const statusText = computed(
  () => hovered.value?.statusLabel || hovered.value?.status || "",
);

function barFill(percent: number): string {
  return fillFor(percent, "healthy");
}
function isSelectedBar(bar: HexHostBar): boolean {
  return bar.label.toLowerCase() === props.metricLabel.toLowerCase();
}

// Legacy fallback rows (when a caller has not supplied `bars`/`meta`).
const fallbackRows = computed<HexHostMetric[]>(() => {
  if (!hovered.value) return [];
  const rows: HexHostMetric[] = [];
  const seen = new Set<string>();
  const metricLabels = new Set((hovered.value.metrics ?? []).map((m) => m.label.toLowerCase()));
  if (!metricLabels.has(props.metricLabel.toLowerCase())) {
    rows.push({ label: props.metricLabel, value: `${hovered.value.value.toFixed(0)}%` });
  }
  for (const m of hovered.value.metrics ?? []) {
    const key = m.label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push(m);
  }
  return rows;
});
</script>

<template>
  <div class="tfo-hex-host-map" :class="{ 'is-grid': gridMode }">
    <div
      v-if="loading"
      class="hex-empty"
    >
      Loading hosts…
    </div>
    <div
      v-else-if="hosts.length === 0"
      class="hex-empty"
    >
      <TfoIcon
        icon="carbon:hexagon-outline"
        :size="28"
      />
      <span>No hosts to display</span>
    </div>

    <template v-else>
      <div class="hex-canvas">
        <svg
          class="hex-svg"
          :viewBox="viewBox"
          :style="gridMode ? { width: `${dims.w}px` } : undefined"
          preserveAspectRatio="xMidYMid meet"
          @mousemove="onMove"
        >
          <g
            v-for="p in placed"
            :key="p.host.id"
            class="hex-group"
            :class="{ 'is-active': hovered?.id === p.host.id }"
            @mouseenter="onEnter(p.host, $event)"
            @mouseleave="onLeave"
            @click="emit('host-click', p.host.id)"
          >
            <path
              class="hex-socket"
              :d="p.socketPath"
            />
            <path
              class="hex-cell"
              :d="p.path"
              :fill="p.fill"
              :stroke="p.ring"
            />
            <text
              v-if="p.name"
              class="hex-label-name"
              :x="p.cx"
              :y="p.id ? p.cy - idFont * 0.55 : p.cy"
              text-anchor="middle"
              dominant-baseline="middle"
              :font-size="nameFont"
            >{{ p.name }}</text>
            <text
              v-if="p.id"
              class="hex-label-id"
              :x="p.cx"
              :y="p.cy + nameFont * 0.75"
              text-anchor="middle"
              dominant-baseline="middle"
              :font-size="idFont"
            >{{ p.id }}</text>
          </g>
        </svg>
      </div>

      <!-- Legend: metric (unit) + color→value stops -->
      <div class="hex-legend">
        <span class="hex-legend-title">{{ metricLabel }} (%)</span>
        <span
          v-for="s in legendStops"
          :key="s.label"
          class="hex-legend-item"
        >
          <span class="hex-legend-swatch" :style="{ background: s.color }" />{{ s.label }}
        </span>
      </div>
    </template>

    <!-- Rich tooltip (standard TFO surface, custom host-detail body) -->
    <TfoTooltip
      :visible="!!hovered"
      :x="tipPos.x"
      :y="tipPos.y"
      :title="hovered?.name"
      :subtitle="hovered?.subtitle"
      :accent-color="hovered ? ringFor(hovered.status) : undefined"
      :rows="hasRich ? [] : fallbackRows"
    >
      <template v-if="hasRich" #default>
        <div class="hex-tip">
          <div class="hex-tip-top">
            <span
              v-if="hovered?.id && hovered.id !== hovered.name"
              class="hex-tip-id"
            >{{ hovered?.id }}</span>
            <span
              v-if="statusText"
              class="hex-tip-status"
              :style="{ color: hovered ? ringFor(hovered.status) : undefined }"
            >{{ statusText }}</span>
          </div>

          <div
            v-if="tipBars.length"
            class="hex-tip-bars"
          >
            <div
              v-for="bar in tipBars"
              :key="bar.label"
              class="hex-tip-bar"
              :class="{ 'is-selected': isSelectedBar(bar) }"
            >
              <span class="hex-tip-bar-label">{{ bar.label }}</span>
              <span class="hex-tip-track">
                <span
                  class="hex-tip-fill"
                  :style="{ width: `${Math.min(100, Math.max(0, bar.percent))}%`, background: barFill(bar.percent) }"
                />
              </span>
              <span class="hex-tip-bar-val">{{ bar.value ?? `${bar.percent.toFixed(0)}%` }}</span>
            </div>
          </div>

          <div
            v-if="tipMeta.length"
            class="hex-tip-meta"
          >
            <div
              v-for="m in tipMeta"
              :key="m.label"
              class="hex-tip-meta-row"
            >
              <TfoIcon
                v-if="m.icon"
                :icon="m.icon"
                :size="12"
                class="hex-tip-meta-ic"
              />
              <span class="hex-tip-meta-label">{{ m.label }}</span>
              <span class="hex-tip-meta-val">{{ m.value }}</span>
            </div>
          </div>
        </div>
      </template>
    </TfoTooltip>
  </div>
</template>

<style scoped src="@/platform/styles/components/_tfo-hex-host-map.scss"></style>
