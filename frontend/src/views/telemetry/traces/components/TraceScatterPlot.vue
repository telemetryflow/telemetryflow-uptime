<script setup lang="ts">
/**
 * TraceScatterPlot.vue — TRC10005
 *
 * Self-contained scatter chart: duration per trace over time. Each dot is a
 * trace; green = success, red = error. Built directly from `scatterData`
 * (split by hasError). `legendSeries` is legend-only (data: []) and drives
 * the TfoChartPanel series-query bar.
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { storeToRefs } from "pinia";
import { TfoChartPanel } from "@/platform";
import { useTimeRangeStore } from "@/platform/stores/time-range";
import { useAppStore } from "@/store/app";
import type { EChartsOption } from "echarts";
import type { TraceScatterPoint } from "@/types";
import type { ChartSeries } from "@/utils/telemetry";
import {
  tfoTooltipContainer,
  tfoTooltipHtml,
} from "@/platform/utils/tfoEChartsTooltip";

const { t } = useI18n();
// Timezone: header syncs both stores, timeRangeStore is the canonical source.
const timeRangeStore = useTimeRangeStore();
const { timezone } = storeToRefs(timeRangeStore);
// Range: the header time pill writes ONLY to appStore.globalTimeRange, and
// TfoChart pins the x-axis min/max from the same source — so isWide MUST read
// it too, or the axis extent and label format disagree with the header.
const appStore = useAppStore();
const { globalTimeRange } = storeToRefs(appStore);

const props = defineProps<{
  scatterData: TraceScatterPoint[];
  legendSeries: ChartSeries[];
}>();

const scatterOption = computed<EChartsOption>(() => {
  const successData = props.scatterData
    .filter((d) => !d.hasError)
    .map((d) => [d.timestamp, d.duration]);
  const errorData = props.scatterData
    .filter((d) => d.hasError)
    .map((d) => [d.timestamp, d.duration]);

  // Timezone-aware formatter matching TRC10006 exactly:
  // same-day range → HH:mm:ss, multi-day range → yyyy-mm-dd HH:mm:ss
  const tz = timezone.value || "UTC";
  const rangeMs = globalTimeRange.value.end - globalTimeRange.value.start;
  const isWide = rangeMs > 24 * 60 * 60 * 1000;
  const axisTimeFmt = (value: number) => {
    try {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone: tz,
        year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
      }).formatToParts(new Date(Number(value)));
      const p: Record<string, string> = {};
      parts.forEach(({ type, value: v }) => { p[type] = v; });
      const time = `${p.hour}:${p.minute}:${p.second}`;
      return isWide ? `${p.year}-${p.month}-${p.day} ${time}` : time;
    } catch {
      const d = new Date(Number(value));
      const pad = (n: number) => String(n).padStart(2, "0");
      const time = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
      return isWide
        ? `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${time}`
        : time;
    }
  };
  return {
    grid: { left: 18, right: 16, top: 30, bottom: 60, containLabel: true },
    xAxis: {
      type: "time",
      axisLabel: { color: "#94a3b8", fontSize: 10, formatter: axisTimeFmt },
    },
    yAxis: {
      type: "value",
      name: t("telemetry.traces.scatter.durationMs"),
      axisLabel: { color: "#94a3b8", fontSize: 10 },
    },
    tooltip: {
      trigger: "item",
      ...tfoTooltipContainer(),
      confine: true,
      formatter: (p: any) => {
        const ts = Number(p.value[0]);
        let dt: string;
        try {
          const parts = new Intl.DateTimeFormat("en-CA", {
            timeZone: timezone.value || "UTC",
            year: "numeric", month: "2-digit", day: "2-digit",
            hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
          }).formatToParts(new Date(ts));
          const p2: Record<string, string> = {};
          parts.forEach(({ type, value }) => { p2[type] = value; });
          dt = `${p2.year}-${p2.month}-${p2.day} ${p2.hour}:${p2.minute}:${p2.second}`;
        } catch {
          const d = new Date(ts);
          const pad = (n: number) => String(n).padStart(2, "0");
          dt = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
        }
        const dur = (p.value[1] ?? 0).toFixed(1);
        return tfoTooltipHtml({
          title: p.seriesName,
          subtitle: dt,
          rows: [{ label: t("telemetry.traces.fields.duration"), value: `${dur} ms` }],
        });
      },
    },
    series: [
      {
        type: "scatter" as const,
        name: "Success",
        data: successData,
        symbolSize: 5,
        itemStyle: { color: "#22c55e", opacity: 0.7 },
      },
      {
        type: "scatter" as const,
        name: "Error",
        data: errorData,
        symbolSize: 6,
        itemStyle: { color: "#ef4444", opacity: 0.8 },
      },
    ],
  };
});

// Query rows for the TfoChartPanel query bar (built in script — not inline in
// template to avoid SFC parse issues with nested quotes).
const queries = computed(() =>
  props.legendSeries.map((s) => ({
    label: s.name,
    color: s.color || "#3b82f6",
    query:
      s.name === "Success"
        ? "FETCH traces WHERE status=OK"
        : "FETCH traces WHERE status=ERROR",
    enabled: true,
  })),
);
</script>

<template>
  <TfoChartPanel
    :title="t('telemetry.traces.scatter.title')"
    icon="chart-scatter"
    :subtitle="t('telemetry.traces.scatter.subtitle')"
    :option="scatterOption"
    :show-type-toggle="false"
    unit="ms"
    widget-id="TRC10005"
    signal="traces"
    :description="t('telemetry.traces.scatter.description')"
    show-query-bar
    :query-collapsed="true"
    :queries="queries"
  />
</template>
