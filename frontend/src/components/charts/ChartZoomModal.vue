<script setup lang="ts">
import { computed, ref, watch, useSlots, nextTick, provide } from "vue";
import { Icon } from "@iconify/vue";
import * as echarts from "echarts/core";
import TimeSeriesChart from "./TimeSeriesChart.vue";
import HeatmapChart from "./HeatmapChart.vue";
import ScatterChart from "./ScatterChart.vue";
import type { HeatmapDataPoint } from "./HeatmapChart.vue";
import type { TraceScatterPoint } from "@/types";
import type { ChartDisplayType } from "./ChartTypeToggle.vue";
import { useAppStore } from "@/store";
import { chartColors, formatChartValue } from "@/config/theme";
import { formatTimeRangeSuffix } from "@/utils";
import dayjs from "dayjs";

const slots = useSlots();

// Provide zoom mode flag so child charts can use full height
provide("isInZoomModal", true);

interface SeriesData {
  name: string;
  data: Array<[number, number]>;
  color?: string;
}

const props = withDefaults(
  defineProps<{
    show: boolean;
    title?: string;
    height?: string;
    chartType?: ChartDisplayType;
    showChartTypeToggle?: boolean;
    series?: SeriesData[];
    unit?: string;
    areaStyle?: boolean;
    embedChart?: boolean; // When true, renders TimeSeriesChart directly instead of using slot
    tooltipSize?: "small" | "medium" | "standard";
    /** Override heatmap data — renders HeatmapChart directly in modal (avoids slot height issues) */
    overrideHeatmapData?: {
      xCategories: string[];
      yCategories: string[];
      data: HeatmapDataPoint[];
      maxValue?: number;
    };
    /** Override scatter data — renders ScatterChart directly in modal (avoids slot height issues) */
    overrideScatterData?: TraceScatterPoint[];
    /** Fixed time badge label (e.g. "30d") — overrides the computed global time range label */
    overrideTimeBadge?: string;
  }>(),
  {
    title: "Chart View",
    height: "80vh",
    showChartTypeToggle: true,
    unit: "",
    areaStyle: false,
    embedChart: false,
    tooltipSize: "small",
  },
);

const emit = defineEmits<{
  (e: "update:show", value: boolean): void;
  (e: "update:chartType", value: ChartDisplayType): void;
  (e: "close"): void;
}>();

const appStore = useAppStore();
const chartContainerRef = ref<HTMLElement>();
const embeddedChartRef = ref<InstanceType<typeof TimeSeriesChart>>();

// Controls whether heatmap/scatter render — delayed so they mount AFTER modal animation
const showHeatmap = ref(false);
const showScatter = ref(false);

// Pixel height for embedded heatmap/scatter.
// Computed from the container's actual offsetHeight after the modal animation settles.
// Using px (not % or vh) guarantees ECharts reads the right value at init time.
const embeddedChartHeight = ref("600px");

// Determine if we should use embedded chart (when embedChart is true or no slot content)
const useEmbeddedChart = computed(() => {
  return (
    props.embedChart ||
    (!slots.default && props.series && props.series.length > 0)
  );
});

// Track hovered data point
const hoveredDataIndex = ref<number | null>(null);
const hoveredTime = ref<string | null>(null);

// Track visible data range (for zoom)
const visibleRange = ref<{ start: number; end: number }>({
  start: 0,
  end: 100,
});

// Track hidden series (by name) for toggle functionality
const hiddenSeries = ref<Set<string>>(new Set());

// Guard flag to prevent legendselectchanged handler from re-syncing
// when the change originated from our own dispatchAction call.
let skipLegendSync = false;

// Toggle series visibility via right-panel legend click.
// Updates hiddenSeries ref for the right-panel UI, then dispatches
// legendToggleSelect directly to ECharts (setOption with legend.selected
// does not reliably toggle series after initialization).
function toggleSeries(seriesName: string) {
  const newHidden = new Set(hiddenSeries.value);
  if (newHidden.has(seriesName)) {
    newHidden.delete(seriesName);
  } else {
    newHidden.add(seriesName);
  }
  hiddenSeries.value = newHidden;

  // Dispatch legend toggle directly to the chart instance
  const chart = useEmbeddedChart.value
    ? embeddedChartRef.value?.getChartInstance?.()
    : connectedChart.value;
  if (chart) {
    skipLegendSync = true;
    chart.dispatchAction({
      type: "legendToggleSelect",
      name: seriesName,
    });
    skipLegendSync = false;
  }
}

// Check if a series is hidden
function isSeriesHidden(seriesName: string): boolean {
  return hiddenSeries.value.has(seriesName);
}

const visible = computed({
  get: () => props.show,
  set: (value: boolean) => {
    emit("update:show", value);
    if (!value) emit("close");
  },
});

// Get colors for legend
const colors = computed(() =>
  appStore.isDarkMode ? chartColors.dark : chartColors.light,
);

// Get time range display from global store
const timeRangeDisplay = computed(() => {
  const { start, end } = appStore.globalTimeRange;
  return formatTimeRangeSuffix(start, end);
});

// Check if we have series data to show legend
const hasLegend = computed(() => props.series && props.series.length > 0);

// Heatmap legend panel: shown when overrideHeatmapData has data
const hasHeatmapLegend = computed(
  () => !!(props.overrideHeatmapData && props.overrideHeatmapData.data.length > 0),
);

const heatmapBucketCount = computed(() => {
  if (!props.overrideHeatmapData) return 0;
  return new Set(props.overrideHeatmapData.data.map((d) => d.x)).size;
});

function calcHeatmapSeriesStats(points: Array<{ x: number; value: number }>) {
  if (points.length === 0) return { min: 0, max: 0, avg: 0, last: 0 };
  const values = points.map((p) => p.value);
  const maxX = Math.max(...points.map((p) => p.x));
  const lastSlotTotal = points
    .filter((p) => p.x === maxX)
    .reduce((s, p) => s + p.value, 0);
  return {
    min: Math.min(...values),
    max: Math.max(...values),
    avg: Math.round(values.reduce((s, v) => s + v, 0) / values.length),
    last: lastSlotTotal,
  };
}

const heatmapLatencyStats = computed(() => {
  const pts = (props.overrideHeatmapData?.data ?? [])
    .filter((d) => !d.isError)
    .map((d) => ({ x: d.x, value: d.value }));
  return calcHeatmapSeriesStats(pts);
});

const heatmapErrorStats = computed(() => {
  const pts = (props.overrideHeatmapData?.data ?? [])
    .filter((d) => d.isError)
    .map((d) => ({ x: d.x, value: d.value }));
  return calcHeatmapSeriesStats(pts);
});

const heatmapTotalCount = computed(() =>
  (props.overrideHeatmapData?.data ?? []).reduce((s, d) => s + d.value, 0),
);

// Check if single series for special stats display
const isSingleSeries = computed(
  () => props.series && props.series.length === 1,
);

// Check if exactly 2 series for 2x2 grid layout (Design 3)
const isTwoSeries = computed(() => props.series && props.series.length === 2);

// Computed legend selected state for TimeSeriesChart prop binding.
// Always returns an explicit object so chart option merges preserve state
// (e.g. after chart type changes that cause option recompute).
const legendSelected = computed(() => {
  if (!props.series) return undefined;
  const selected: Record<string, boolean> = {};
  props.series.forEach((s) => {
    selected[s.name] = !hiddenSeries.value.has(s.name);
  });
  return selected;
});

// Filter data based on visible range (percentage 0-100)
function getVisibleData(
  data: Array<[number, number]>,
): Array<[number, number]> {
  if (data.length === 0) return data;

  const startIdx = Math.floor((visibleRange.value.start / 100) * data.length);
  const endIdx = Math.ceil((visibleRange.value.end / 100) * data.length);

  return data.slice(startIdx, endIdx);
}

// Calculate stats for data
function calculateStats(data: Array<[number, number]>) {
  if (data.length === 0) return { min: 0, max: 0, avg: 0, last: 0 };

  const values = data.map((d) => d[1]);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const avg = values.reduce((acc, v) => acc + v, 0) / values.length;
  const last = values[values.length - 1];

  return { min, max, avg, last };
}

// Single series stats (based on visible range)
const singleSeriesStats = computed(() => {
  if (!props.series || props.series.length !== 1) return null;
  const data = getVisibleData(props.series[0].data);
  return calculateStats(data);
});

// Visible points count (works for both single and multi-series - sums all series)
const visiblePointsCount = computed(() => {
  if (!props.series || props.series.length === 0) return 0;
  return props.series.reduce(
    (sum, s) => sum + getVisibleData(s.data).length,
    0,
  );
});

// Total points count (works for both single and multi-series - sums all series)
const totalPointsCount = computed(() => {
  if (!props.series || props.series.length === 0) return 0;
  return props.series.reduce((sum, s) => sum + s.data.length, 0);
});

// Single series color
const singleSeriesColor = computed(() => {
  if (!props.series || props.series.length !== 1) return colors.value[0];
  return props.series[0].color || colors.value[0];
});

// Get current value when hovering (for single series)
const currentHoverValue = computed(() => {
  if (
    !props.series ||
    props.series.length !== 1 ||
    hoveredDataIndex.value === null
  )
    return null;
  const data = props.series[0].data;
  if (hoveredDataIndex.value >= 0 && hoveredDataIndex.value < data.length) {
    return data[hoveredDataIndex.value][1];
  }
  return null;
});

// Get value at specific data index
function getValueAtIndex(data: Array<[number, number]>, index: number): number {
  if (index >= 0 && index < data.length) {
    return data[index][1];
  }
  return 0;
}

// Compute legend items with colors and stats for each series (for multi-series)
// Stats are based on the visible range
// Colors: use series.color if provided, otherwise use theme colors (reliable fallback)
const legendItems = computed(() => {
  if (!props.series) return [];

  return props.series.map((s, index) => {
    // Simple, reliable color logic: series.color > theme colors
    const color = s.color || colors.value[index % colors.value.length];
    const visibleData = getVisibleData(s.data);
    const stats = calculateStats(visibleData);
    const currentValue =
      hoveredDataIndex.value !== null
        ? getValueAtIndex(s.data, hoveredDataIndex.value)
        : null;

    return {
      name: s.name,
      color,
      min: stats.min,
      max: stats.max,
      avg: stats.avg,
      last: stats.last,
      current: currentValue,
      visiblePoints: visibleData.length,
      totalPoints: s.data.length,
    };
  });
});

function formatValue(val: number): string {
  return formatChartValue(val, props.unit, 1);
}

// When unit is byte-based (or byte-rate), formatChartValue already includes
// the unit suffix (e.g. "33.3 GiB" / "2.5 GiB/s"), so we suppress the extra
// {{ unit }} in the template to avoid double display.
const BYTE_UNITS = new Set(["bytes", "byte", "b", "B", "Bi", "bi", "bytespersec", "bytes/s", "B/s"]);
const BYTE_RATE_UNITS = new Set(["kb/s", "kib/s", "mb/s", "mib/s", "gb/s", "gib/s"]);
const displayUnit = computed(() => {
  if (props.unit && (BYTE_UNITS.has(props.unit) || BYTE_RATE_UNITS.has(props.unit.toLowerCase()))) return "";
  return props.unit ?? "";
});

function setChartType(type: ChartDisplayType) {
  emit("update:chartType", type);
}

function closeModal() {
  visible.value = false;
}

// Track connected chart instance to avoid duplicate listeners
const connectedChart = ref<any>(null);

// Setup chart event listeners by finding chart in container
function setupChartListeners() {
  if (!props.series) return;

  // For embedded chart, use the ref directly
  if (useEmbeddedChart.value && embeddedChartRef.value) {
    const chartInstance = embeddedChartRef.value.getChartInstance?.();
    if (chartInstance && chartInstance !== connectedChart.value) {
      connectedChart.value = chartInstance;
      setupChartEvents(chartInstance);
      return;
    }
  }

  // For slot content, try to find chart in container
  if (!chartContainerRef.value) return;

  // Method 1: Find canvas and traverse up to find ECharts container
  const canvasElements = chartContainerRef.value.querySelectorAll("canvas");
  for (const canvas of canvasElements) {
    let element: HTMLElement | null = canvas.parentElement;
    while (element && element !== chartContainerRef.value) {
      const chart = echarts.getInstanceByDom(element);
      if (chart && chart !== connectedChart.value) {
        connectedChart.value = chart;
        setupChartEvents(chart);
        return;
      }
      element = element.parentElement;
    }
  }

  // Method 2: Find via _echarts_instance_ attribute
  const vChartEl = chartContainerRef.value.querySelector(
    "[_echarts_instance_]",
  );
  if (vChartEl) {
    const chart = echarts.getInstanceByDom(vChartEl as HTMLElement);
    if (chart && chart !== connectedChart.value) {
      connectedChart.value = chart;
      setupChartEvents(chart);
      return;
    }
  }

  // Method 3: Try all div elements
  const divElements = chartContainerRef.value.querySelectorAll("div");
  for (const div of divElements) {
    const chart = echarts.getInstanceByDom(div as HTMLElement);
    if (chart && chart !== connectedChart.value) {
      connectedChart.value = chart;
      setupChartEvents(chart);
      return;
    }
  }
}

// Helper to update visible range from chart
function updateVisibleRangeFromChart(chartInstance: any) {
  const option = chartInstance.getOption();
  if (option.dataZoom && option.dataZoom.length > 0) {
    const zoom = option.dataZoom[0];
    const newStart = zoom.start ?? 0;
    const newEnd = zoom.end ?? 100;
    // Only update if changed to avoid unnecessary reactivity
    if (
      visibleRange.value.start !== newStart ||
      visibleRange.value.end !== newEnd
    ) {
      visibleRange.value = { start: newStart, end: newEnd };
    }
  }
}

function setupChartEvents(chartInstance: any) {
  // Listen for updateAxisPointer event (triggered when hovering)
  chartInstance.on("updateAxisPointer", (params: any) => {
    if (params.axesInfo && params.axesInfo.length > 0) {
      const axisInfo = params.axesInfo[0];
      if (axisInfo.seriesDataIndices && axisInfo.seriesDataIndices.length > 0) {
        const dataIndex = axisInfo.seriesDataIndices[0].dataIndex;
        hoveredDataIndex.value = dataIndex;
        if (props.series && props.series[0]?.data[dataIndex]) {
          const timestamp = props.series[0].data[dataIndex][0];
          const zone = appStore.chartTimezone;
          hoveredTime.value =
            zone === "UTC"
              ? dayjs.utc(timestamp).format("HH:mm:ss")
              : dayjs.utc(timestamp).tz(zone).format("HH:mm:ss");
        }
      }
    }
  });

  // Listen for legend selection changes (from bottom ECharts legend clicks).
  // Syncs our hiddenSeries ref to keep the right-panel legend UI in sync.
  // Skip when the change originated from our own dispatchAction in toggleSeries.
  chartInstance.on("legendselectchanged", (params: any) => {
    if (skipLegendSync) return;
    if (params.selected && props.series) {
      const newHidden = new Set<string>();
      props.series.forEach((s) => {
        if (params.selected[s.name] === false) {
          newHidden.add(s.name);
        }
      });
      hiddenSeries.value = newHidden;
    }
  });

  // Listen for dataZoom event (triggered when zooming via slider or inside)
  // Use both event name formats for compatibility
  const handleDataZoom = () => {
    updateVisibleRangeFromChart(chartInstance);
  };

  chartInstance.on("dataZoom", handleDataZoom);
  chartInstance.on("datazoom", handleDataZoom);

  // Also listen for finished event which fires after any chart update
  chartInstance.on("finished", () => {
    updateVisibleRangeFromChart(chartInstance);
  });

  // Handle mouse leave on chart
  chartInstance.getZr().on("globalout", () => {
    hoveredDataIndex.value = null;
    hoveredTime.value = null;
  });

  // Get initial zoom state
  updateVisibleRangeFromChart(chartInstance);
}

// Force resize on all ECharts instances inside the chart container.
// Called after modal open animation completes so canvas dimensions are correct.
function resizeChartsInContainer() {
  if (!chartContainerRef.value) return;
  const divElements = chartContainerRef.value.querySelectorAll("div");
  for (const div of divElements) {
    const chart = echarts.getInstanceByDom(div as HTMLElement);
    if (chart) {
      chart.resize();
    }
  }
}

// Helper to reconnect to chart after DOM changes
async function reconnectChart() {
  // Clear old connection but preserve hidden series state
  connectedChart.value = null;

  // Wait for DOM to render, then try to find chart with retries
  await nextTick();
  let retries = 0;
  const maxRetries = 5;
  const tryConnect = () => {
    setupChartListeners();
    if (!connectedChart.value && retries < maxRetries) {
      retries++;
      setTimeout(tryConnect, 200);
    } else if (connectedChart.value) {
      // Hidden state is automatically applied via legendSelected prop binding
    }
  };
  setTimeout(tryConnect, 300);
}

// Watch for modal open to setup listeners
watch(
  () => props.show,
  async (newVal) => {
    if (newVal) {
      // Reset state when modal opens
      visibleRange.value = { start: 0, end: 100 };
      connectedChart.value = null;
      hoveredDataIndex.value = null;
      hoveredTime.value = null;
      hiddenSeries.value = new Set();
      showHeatmap.value = false;
      showScatter.value = false;

      if (props.series) {
        await reconnectChart();
      }

      // Delay mounting heatmap/scatter until modal animation has settled.
      // 1. Measure actual container height (avoids % / vh propagation issues in nested flex).
      // 2. Set px height then mount — ECharts reads offsetHeight and gets the right value.
      setTimeout(async () => {
        // Use viewport-based px — equivalent to "72vh" but as an absolute pixel value.
        // Avoids relying on flex-determined offsetHeight which may be near-zero before content mounts.
        embeddedChartHeight.value = `${Math.round(window.innerHeight * 0.72)}px`;

        if (props.overrideHeatmapData?.data.length) showHeatmap.value = true;
        if (props.overrideScatterData?.length) showScatter.value = true;

        // After Vue mounts the chart, trigger resize to handle any remaining layout shift
        await nextTick();
        resizeChartsInContainer();
      }, 350);
    } else {
      // Reset state when modal closes
      hoveredDataIndex.value = null;
      hoveredTime.value = null;
      visibleRange.value = { start: 0, end: 100 };
      connectedChart.value = null;
      hiddenSeries.value = new Set();
      showHeatmap.value = false;
      showScatter.value = false;
      embeddedChartHeight.value = "600px";
    }
  },
);

// Watch for chart type changes - reconnect to new chart instance
watch(
  () => props.chartType,
  async (newVal, oldVal) => {
    if (props.show && newVal !== oldVal) {
      // Chart type changed while modal is open, need to reconnect
      await reconnectChart();
    }
  },
);
</script>

<template>
  <n-modal
    v-model:show="visible"
    preset="card"
    :style="{ width: '95vw', height: '90vh', maxWidth: '1800px' }"
    :bordered="false"
    :closable="false"
    size="huge"
  >
    <template #header>
      <div style="display:flex;align-items:center;justify-content:space-between;width:100%">
        <div style="display:flex;align-items:center;gap:8px">
          <Icon icon="carbon:chart-line-data" style="flex-shrink:0;color:var(--text-muted,#9ca3af)" />
          <span style="font-size:15px;font-weight:700;color:var(--text-primary)">{{ title }}</span>
          <span
            v-if="overrideTimeBadge || timeRangeDisplay"
            style="display:inline-flex;align-items:center;gap:4px;padding:2px 8px;font-size:11px;font-weight:600;color:#3b82f6;background:rgba(59,130,246,0.1);border-radius:10px"
          >
            <Icon icon="carbon:time" :width="12" :height="12" />
            {{ overrideTimeBadge || timeRangeDisplay }}
          </span>
        </div>
        <div style="display:flex;align-items:center;gap:8px">
          <div
            v-if="chartType !== undefined && showChartTypeToggle"
            style="display:flex;align-items:center;gap:1px;border:1px solid var(--border-subtle);border-radius:6px;overflow:hidden"
          >
            <button
              v-for="opt in ([
                { type: 'line' as ChartDisplayType, icon: 'carbon:chart-line' },
                { type: 'area' as ChartDisplayType, icon: 'carbon:chart-area' },
                { type: 'bar' as ChartDisplayType, icon: 'carbon:table' },
              ])"
              :key="opt.type"
              :style="{ display:'flex', alignItems:'center', justifyContent:'center', width:'30px', height:'28px', border:'none', cursor:'pointer', background: chartType === opt.type ? 'var(--primary,#3b82f6)' : 'transparent', color: chartType === opt.type ? '#fff' : 'var(--text-muted,#9ca3af)' }"
              @click="setChartType(opt.type)"
            >
              <Icon :icon="opt.icon" :width="16" :height="16" />
            </button>
          </div>
          <button
            style="display:inline-flex;align-items:center;justify-content:center;width:32px;height:32px;border:none;background:transparent;border-radius:6px;cursor:pointer;color:var(--text-muted,#9ca3af)"
            @click="closeModal"
          >
            <Icon icon="carbon:close" :width="20" :height="20" />
          </button>
        </div>
      </div>
    </template>

    <div :style="{ display:'flex', flex:'1', overflow:'hidden', minHeight:'0', flexDirection: (hasLegend || hasHeatmapLegend) ? 'row' : 'column' }">
      <div
        ref="chartContainerRef"
        :style="{ flex:'1', position:'relative', minHeight:'0', overflow:'hidden', height }"
      >
        <!-- Embedded TimeSeriesChart when no slot content provided -->
        <TimeSeriesChart
          v-if="useEmbeddedChart && series"
          ref="embeddedChartRef"
          :series="series"
          :unit="unit"
          :height="height"
          show-legend
          :chart-type="chartType"
          :area-style="areaStyle"
          :legend-selected="legendSelected"
          :tooltip-size="tooltipSize"
          show-zoom
          no-sync
          hide-time-badge
        />
        <!-- Heatmap -->
        <HeatmapChart
          v-else-if="showHeatmap && overrideHeatmapData && overrideHeatmapData.data.length > 0"
          :key="'heatmap-modal'"
          :x-categories="overrideHeatmapData.xCategories"
          :y-categories="overrideHeatmapData.yCategories"
          :data="overrideHeatmapData.data"
          :max-value="overrideHeatmapData.maxValue"
          :height="embeddedChartHeight"
          tooltip-size="small"
          show-zoom
          no-sync
          hide-time-badge
        />
        <!-- Scatter -->
        <ScatterChart
          v-else-if="showScatter && overrideScatterData && overrideScatterData.length > 0"
          :key="'scatter-modal'"
          :data="overrideScatterData"
          :height="embeddedChartHeight"
          tooltip-size="small"
          no-sync
          hide-time-badge
        />
        <!-- Slot content for other custom charts -->
        <slot v-else />
      </div>

      <!-- Heatmap Legend Panel -->
      <div
        v-if="hasHeatmapLegend"
        style="width:clamp(240px,22vw,320px);min-width:0;flex-shrink:0;overflow-y:auto;overflow-x:hidden;border-left:1px solid var(--border-subtle);padding:12px;display:flex;flex-direction:column;gap:8px;box-sizing:border-box"
      >
        <div style="display:flex;align-items:center;justify-content:space-between">
          <span style="font-size:12px;font-weight:600;color:var(--text-primary);text-transform:uppercase;letter-spacing:0.05em">Legend</span>
          <span style="font-size:10px;font-weight:600;color:#3b82f6;background:rgba(59,130,246,0.1);padding:1px 6px;border-radius:8px">2 series</span>
        </div>
        <div style="display:flex;align-items:center;gap:6px;font-size:11px;color:var(--text-muted,#9ca3af)">
          <Icon icon="carbon:data-vis-1" :width="14" :height="14" />
          <span>{{ heatmapBucketCount }} time buckets</span>
        </div>

        <!-- Latency series stats -->
        <div style="padding:8px 0">
          <div style="display:flex;align-items:center;gap:6px;margin-bottom:8px">
            <span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:#3b82f6;flex-shrink:0" />
            <span style="font-size:12px;font-weight:500;color:var(--text-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">Latency</span>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
            <div v-for="stat in ([{l:'MIN',v:heatmapLatencyStats.min},{l:'MAX',v:heatmapLatencyStats.max},{l:'AVG',v:heatmapLatencyStats.avg},{l:'LAST',v:heatmapLatencyStats.last}])" :key="stat.l" style="display:flex;flex-direction:column;gap:2px">
              <span style="font-size:9px;font-weight:700;letter-spacing:0.08em;color:var(--text-muted,#9ca3af)">{{ stat.l }}</span>
              <span :style="{ fontSize:'11px', fontWeight:'600', color: stat.l==='MIN' ? '#22c55e' : stat.l==='MAX' ? '#ef4444' : stat.l==='AVG' ? '#f59e0b' : 'var(--text-primary)' }">{{ stat.v.toLocaleString() }}</span>
            </div>
          </div>
        </div>

        <!-- Errors series stats -->
        <div style="padding:8px 0;border-top:1px solid var(--border-subtle)">
          <div style="display:flex;align-items:center;gap:6px;margin-bottom:8px">
            <span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:#ef4444;flex-shrink:0" />
            <span style="font-size:12px;font-weight:500;color:var(--text-primary)">Errors</span>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
            <div v-for="stat in ([{l:'MIN',v:heatmapErrorStats.min},{l:'MAX',v:heatmapErrorStats.max},{l:'AVG',v:heatmapErrorStats.avg},{l:'LAST',v:heatmapErrorStats.last}])" :key="stat.l" style="display:flex;flex-direction:column;gap:2px">
              <span style="font-size:9px;font-weight:700;letter-spacing:0.08em;color:var(--text-muted,#9ca3af)">{{ stat.l }}</span>
              <span :style="{ fontSize:'11px', fontWeight:'600', color: stat.l==='MIN' ? '#22c55e' : stat.l==='MAX' ? '#ef4444' : stat.l==='AVG' ? '#f59e0b' : 'var(--text-primary)' }">{{ stat.v.toLocaleString() }}</span>
            </div>
          </div>
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;padding-top:8px;border-top:1px solid var(--border-subtle)">
          <span style="font-size:11px;color:var(--text-muted,#9ca3af)">Total requests</span>
          <span style="font-size:12px;font-weight:600;color:var(--text-primary)">{{ heatmapTotalCount.toLocaleString() }}</span>
        </div>
      </div>

      <!-- Legend Panel (only shown when series data is provided) -->
      <div
        v-if="hasLegend"
        style="width:clamp(240px,22vw,320px);min-width:0;flex-shrink:0;overflow-y:auto;overflow-x:hidden;border-left:1px solid var(--border-subtle);padding:12px;display:flex;flex-direction:column;gap:8px;box-sizing:border-box"
      >
        <div style="display:flex;align-items:center;justify-content:space-between">
          <span style="font-size:12px;font-weight:600;color:var(--text-primary);text-transform:uppercase;letter-spacing:0.05em">Legend</span>
          <span style="font-size:10px;font-weight:600;color:#3b82f6;background:rgba(59,130,246,0.1);padding:1px 6px;border-radius:8px">{{ series?.length }} series</span>
        </div>

        <div style="display:flex;align-items:center;gap:6px;font-size:11px;color:var(--text-muted,#9ca3af)">
          <Icon icon="carbon:data-vis-1" :width="14" :height="14" />
          <span>{{ visiblePointsCount }} / {{ totalPointsCount }} points</span>
        </div>

        <!-- Single Series: Show MIN, MAX, AVG, LAST stats -->
        <div
          v-if="isSingleSeries && singleSeriesStats"
          :style="{ opacity: series?.[0] && isSeriesHidden(series[0].name) ? '0.4' : '1' }"
        >
          <div
            style="display:flex;align-items:center;gap:6px;margin-bottom:8px;cursor:pointer"
            @click="series?.[0] && toggleSeries(series[0].name)"
          >
            <span
              style="display:inline-block;width:10px;height:10px;border-radius:2px;flex-shrink:0"
              :style="{ background: series?.[0] && isSeriesHidden(series[0].name) ? 'var(--text-muted,#9ca3af)' : singleSeriesColor }"
            />
            <span style="font-size:12px;font-weight:500;color:var(--text-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1">{{ series?.[0]?.name }}</span>
            <span v-if="series?.[0] && isSeriesHidden(series[0].name)" style="font-size:10px;color:var(--text-muted,#9ca3af);background:var(--bg-secondary);padding:1px 5px;border-radius:4px">Hidden</span>
          </div>

          <!-- Current value when hovering -->
          <div
            v-if="currentHoverValue !== null && !(series?.[0] && isSeriesHidden(series[0].name))"
            style="padding:6px 8px;background:var(--bg-secondary,rgba(0,0,0,0.04));border-radius:6px;margin-bottom:8px"
          >
            <div style="display:flex;align-items:center;gap:4px;font-size:10px;color:var(--text-muted,#9ca3af);margin-bottom:2px">
              <Icon icon="carbon:location" :width="14" :height="14" />
              {{ hoveredTime }}
            </div>
            <div style="font-size:18px;font-weight:700;color:var(--text-primary)">
              {{ formatValue(currentHoverValue) }} {{ displayUnit }}
            </div>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
            <div v-for="stat in ([{l:'MIN',v:formatValue(singleSeriesStats.min)},{l:'MAX',v:formatValue(singleSeriesStats.max)},{l:'AVG',v:formatValue(singleSeriesStats.avg)},{l:'LAST',v:formatValue(singleSeriesStats.last)}])" :key="stat.l" style="display:flex;flex-direction:column;gap:2px">
              <span style="font-size:9px;font-weight:700;letter-spacing:0.08em;color:var(--text-muted,#9ca3af)">{{ stat.l }}</span>
              <span :style="{ fontSize:'12px', fontWeight:'600', color: stat.l==='MIN' ? '#22c55e' : stat.l==='MAX' ? '#ef4444' : stat.l==='AVG' ? '#f59e0b' : 'var(--text-primary)' }">{{ stat.v }} {{ displayUnit }}</span>
            </div>
          </div>
        </div>

        <!-- Multi Series: Show compact stats for each -->
        <div v-else>
          <div
            v-if="hoveredTime"
            style="display:flex;align-items:center;gap:4px;font-size:11px;color:var(--text-muted,#9ca3af);margin-bottom:8px;padding:4px 6px;background:var(--bg-secondary);border-radius:4px"
          >
            <Icon icon="carbon:location" :width="12" :height="12" />
            <span>{{ hoveredTime }}</span>
          </div>

          <div style="display:flex;flex-direction:column;gap:8px">
            <div
              v-for="item in legendItems"
              :key="item.name"
              :style="{ padding:'8px', border:'1px solid var(--border-subtle)', borderRadius:'6px', cursor:'pointer', opacity: isSeriesHidden(item.name) ? '0.4' : '1' }"
              @click="toggleSeries(item.name)"
            >
              <div style="display:flex;align-items:center;gap:6px;margin-bottom:6px">
                <span style="display:inline-block;width:10px;height:10px;border-radius:2px;flex-shrink:0" :style="{ background: item.color }" />
                <span style="font-size:11px;font-weight:500;color:var(--text-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1">{{ item.name }}</span>
                <span v-if="item.current !== null && !isSeriesHidden(item.name)" style="font-size:10px;font-weight:600;color:var(--text-primary);background:var(--bg-secondary);padding:1px 5px;border-radius:4px;white-space:nowrap">{{ formatValue(item.current) }} {{ displayUnit }}</span>
                <span v-if="isSeriesHidden(item.name)" style="font-size:10px;color:var(--text-muted,#9ca3af)">Hidden</span>
              </div>
              <div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:4px;font-variant-numeric:tabular-nums">
                <div v-for="stat in [{l:'MIN',v:formatValue(item.min)},{l:'MAX',v:formatValue(item.max)},{l:'AVG',v:formatValue(item.avg)},{l:'LAST',v:formatValue(item.last)}]" :key="stat.l" style="display:flex;flex-direction:column;gap:1px">
                  <span style="font-size:8px;font-weight:700;letter-spacing:0.08em;color:var(--text-muted,#9ca3af)">{{ stat.l }}</span>
                  <span :style="{ fontSize:'11px', fontWeight:'600', color: stat.l==='MIN' ? '#22c55e' : stat.l==='MAX' ? '#ef4444' : stat.l==='AVG' ? '#f59e0b' : 'var(--text-primary)' }">{{ stat.v }} {{ displayUnit }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </n-modal>
</template>
