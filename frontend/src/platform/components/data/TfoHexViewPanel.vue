<script setup lang="ts">
/**
 * TfoHexViewPanel — wraps the honeycomb host/pod map with two alternate,
 * hierarchy-aware visualisations and a view switcher:
 *   • Honeycomb        — the Datadog-style hex map (TfoHexHostMap).
 *   • Sunburst         — group → host rings, colour-mapped by the metric value
 *                        with a continuous gradient legend ("visualMap").
 *   • Treemap          — group → host tiles with click-to-drill breadcrumbs
 *                        ("treemap-drilldown").
 * All three share the SAME flat `hosts` input (HexHost[]); the two charts build a
 * two-level tree from each host's `group` field (namespace / region / cluster).
 * Colour thresholds mirror the honeycomb exactly so the three views read alike.
 */
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import VChart from "vue-echarts";
import type { EChartsOption } from "echarts";
import TfoHexHostMap, { type HexHost } from "@/platform/components/data/TfoHexHostMap.vue";
import TfoSegmentedControl, {
  type TfoSegmentOption,
} from "@/platform/components/inputs/TfoSegmentedControl.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { useAppStore } from "@/store";

interface Props {
  hosts: HexHost[];
  metricLabel?: string;
  /** Plural unit for the leaf items shown in a group tooltip (e.g. "pods"). */
  unitLabel?: string;
  loading?: boolean;
  radius?: number;
  gridMode?: boolean;
}
const props = withDefaults(defineProps<Props>(), {
  metricLabel: "Usage",
  unitLabel: "",
  loading: false,
  radius: 58,
  gridMode: false,
});

const emit = defineEmits<{ "host-click": [id: string] }>();

const { t } = useI18n();
const appStore = useAppStore();

// ECharts canvas cannot resolve CSS custom properties — use real colours, flipped
// by theme. (Passing "var(--x)" renders BLACK, which was the ugly border/bar.)
const tileBorder = computed(() => (appStore.isDarkMode ? "#0f172a" : "#ffffff"));
const axisText = computed(() => (appStore.isDarkMode ? "#cbd5e1" : "#475569"));

type ViewMode = "honeycomb" | "sunburst" | "treemap";
const view = ref<ViewMode>("honeycomb");

const VIEW_OPTIONS = computed<TfoSegmentOption[]>(() => [
  { value: "honeycomb", label: t("common.hexView.honeycomb"), icon: "carbon:hexagon-outline" },
  { value: "sunburst", label: t("common.hexView.sunburst"), icon: "carbon:chart-radial" },
  { value: "treemap", label: t("common.hexView.treemap"), icon: "carbon:chart-treemap" },
]);

// ── Shared colour palette + thresholds (identical to the honeycomb fill) ──────
// Both views use the SAME green→red scale: the sunburst via a continuous
// visualMap (which overrides the per-node colour), the treemap via each node's
// explicit threshold colour below.
const PALETTE = ["#16a34a", "#22c55e", "#f59e0b", "#f97316", "#ef4444"];
function colorForValue(value: number): string {
  if (value >= 85) return "#ef4444";
  if (value >= 70) return "#f97316";
  if (value >= 50) return "#f59e0b";
  if (value >= 25) return "#22c55e";
  return "#16a34a";
}
function colorForHost(host: HexHost): string {
  if (host.status === "down") return "#4b5563";
  return colorForValue(host.value);
}

// ── Two-level hierarchy (group → host) built from the flat host list ──────────
interface TreeLeaf {
  name: string;
  value: number;
  hostId: string;
  itemStyle: { color: string };
  _raw: HexHost;
}
interface TreeGroup {
  name: string;
  value?: number;
  itemStyle: { color: string };
  children: TreeLeaf[];
}

const grouped = computed<TreeGroup[]>(() => {
  const map = new Map<string, HexHost[]>();
  const fallback = t("common.none");
  for (const h of props.hosts) {
    const key = h.group || fallback;
    const arr = map.get(key) ?? [];
    arr.push(h);
    map.set(key, arr);
  }
  return [...map.entries()]
    .map(([name, list]) => {
      const avg = list.reduce((s, h) => s + h.value, 0) / Math.max(list.length, 1);
      return {
        name,
        itemStyle: { color: colorForValue(avg) },
        children: list.map((h) => ({
          name: h.name,
          // Slice/tile size ∝ metric (min 2 so a 0% host still shows).
          value: Math.max(h.value, 2),
          hostId: h.id,
          itemStyle: { color: colorForHost(h) },
          _raw: h,
        })),
      };
    })
    .sort((a, b) => b.children.length - a.children.length);
});

// Sunburst feeds a COLOURLESS copy of the tree: the continuous `visualMap`
// colours every node by value, but an explicit per-node `itemStyle.color`
// (which the treemap needs) would OVERRIDE it and flatten the gradient. So the
// sunburst strips all colours and lets visualMap paint — exactly like the
// ECharts sunburst-visualMap reference.
interface BareLeaf {
  name: string;
  value: number;
  hostId: string;
  _raw: HexHost;
}
interface BareGroup {
  name: string;
  children: BareLeaf[];
}
const sunburstData = computed<BareGroup[]>(() =>
  grouped.value.map((g) => ({
    name: g.name,
    children: g.children.map((c) => ({
      name: c.name,
      value: c.value,
      hostId: c.hostId,
      _raw: c._raw,
    })),
  })),
);

const isEmpty = computed(() => props.hosts.length === 0);

// ── Tooltip helpers (shared by sunburst + treemap) ───────────────────────────
function leafTooltip(leaf: TreeLeaf): string {
  const h = leaf._raw;
  const sub = h.subtitle ? `<div style="opacity:.7;font-size:11px">${h.subtitle}</div>` : "";
  return `<div style="font-weight:600">${h.name}</div>${sub}<div style="margin-top:4px">${props.metricLabel}: <b>${h.value.toFixed(0)}%</b></div>`;
}
function groupTooltip(g: TreeGroup): string {
  const unit = props.unitLabel ? ` ${props.unitLabel}` : "";
  return `<div style="font-weight:600">${g.name}</div><div style="opacity:.7;font-size:11px">${g.children.length}${unit}</div>`;
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function nodeTooltip(p: any): string {
  const n = p?.data as TreeLeaf | TreeGroup | undefined;
  if (n && "hostId" in n) return leafTooltip(n as TreeLeaf);
  return n ? groupTooltip(n as TreeGroup) : "";
}

// ── Sunburst option (visualMap-coloured, like the ECharts reference) ──────────
const sunburstOption = computed<EChartsOption>(() => ({
  tooltip: { trigger: "item", confine: true, formatter: nodeTooltip },
  // Continuous colour scale by value — leaf metric 0–100 spans the gradient;
  // group rings (summed) clamp to the high end, exactly like sunburst-visualMap.
  visualMap: {
    type: "continuous",
    min: 0,
    max: 100,
    inRange: { color: PALETTE },
    left: 10,
    bottom: "center",
    orient: "vertical",
    calculable: true,
    text: [`${props.metricLabel} 100`, "0"],
    textStyle: { color: axisText.value, fontSize: 10 },
    itemHeight: 160,
  },
  series: [
    {
      type: "sunburst",
      radius: [0, "90%"],
      center: ["55%", "50%"],
      // Colourless data → visualMap paints every ring by value (the reference
      // look). No per-node itemStyle.color, no r0/r level carving.
      data: sunburstData.value,
      emphasis: { focus: "ancestor" },
      label: {
        rotate: "radial",
        color: "#fff",
        fontFamily: "Inter, system-ui, sans-serif",
        fontSize: 11,
        minAngle: 8,
        overflow: "truncate",
      },
      itemStyle: { borderColor: tileBorder.value, borderWidth: 1.5 },
    },
  ],
}));

// ── Treemap option (drilldown) — coloured by value on the SAME gradient as the
// sunburst so both views read identically. ───────────────────────────────────
const treemapOption = computed<EChartsOption>(() => ({
  tooltip: { trigger: "item", confine: true, formatter: nodeTooltip },
  series: [
    {
      type: "treemap",
      roam: false,
      nodeClick: "zoomToNode",
      leafDepth: 1,
      drillDownIcon: "▸",
      data: grouped.value,
      top: 6,
      left: 6,
      right: 6,
      bottom: 34,
      // Tiles coloured by each node's own threshold colour (same green→red scale
      // as the sunburst); set on the data so ECharts keeps them (its value-based
      // colorMapping falls back to its default categorical palette instead).
      breadcrumb: {
        show: true,
        height: 24,
        bottom: 4,
        emptyItemWidth: 25,
        itemStyle: {
          color: appStore.isDarkMode ? "#1e293b" : "#e2e8f0",
          borderColor: "transparent",
          textStyle: { color: axisText.value },
        },
      },
      label: {
        show: true,
        color: "#fff",
        fontFamily: "Inter, system-ui, sans-serif",
        fontSize: 12,
        textShadowColor: "rgba(0,0,0,0.35)",
        textShadowBlur: 2,
        overflow: "truncate",
      },
      upperLabel: {
        show: true,
        height: 22,
        color: "#fff",
        fontWeight: 600,
      },
      itemStyle: { borderColor: tileBorder.value, borderWidth: 2, gapWidth: 2 },
      levels: [
        // Root level: hide the upper-label bar (it rendered a black "undefined").
        {
          upperLabel: { show: false },
          itemStyle: { borderColor: tileBorder.value, borderWidth: 0, gapWidth: 4 },
        },
        { itemStyle: { borderColor: tileBorder.value, gapWidth: 2 } },
      ],
    },
  ],
}));

const chartOption = computed<EChartsOption>(() =>
  view.value === "sunburst" ? sunburstOption.value : treemapOption.value,
);

// Leaf clicks → emit host-click (parity with the honeycomb).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function onChartClick(p: any): void {
  const leaf = p?.data as TreeLeaf | undefined;
  if (leaf && leaf.hostId) emit("host-click", leaf.hostId);
}
</script>

<template>
  <div class="tfo-hex-view-panel">
    <div class="hex-view-toolbar">
      <TfoSegmentedControl
        v-model="view"
        :options="VIEW_OPTIONS"
        size="small"
      />
    </div>

    <div class="hex-view-body">
      <TfoHexHostMap
        v-if="view === 'honeycomb'"
        :hosts="hosts"
        :metric-label="metricLabel"
        :loading="loading"
        :radius="radius"
        :grid-mode="gridMode"
        @host-click="(id: string) => emit('host-click', id)"
      />

      <template v-else>
        <div
          v-if="isEmpty"
          class="hex-view-empty"
        >
          <TfoIcon
            icon="carbon:chart-treemap"
            :size="28"
          />
          <span>{{ t("common.noData") }}</span>
        </div>
        <div
          v-else
          class="hex-view-chart"
        >
          <VChart
            :option="chartOption"
            autoresize
            @click="onChartClick"
          />
        </div>

        <!-- Gradient value legend (the "visualMap" colour scale) -->
        <div
          v-if="!isEmpty"
          class="hex-view-legend"
        >
          <span class="hex-view-legend__label">{{ metricLabel }} (%)</span>
          <span class="hex-view-legend__0">0</span>
          <span
            class="hex-view-legend__bar"
            :style="{ background: `linear-gradient(90deg, ${PALETTE.join(',')})` }"
          />
          <span class="hex-view-legend__100">100</span>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped src="@/platform/styles/components/_tfo-hex-view-panel.scss"></style>
