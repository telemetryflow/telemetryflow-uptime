import { computed, ref, watch } from "vue";
import type { EChartsOption } from "echarts";
import { useAppStore } from "@/store";
import { SERIES_COLORS } from "@/platform/charts/chart-colors";
import { aiObsMetricsApi, type AiObsTimeseriesBucket } from "@/api/ai-obs-metrics";

/**
 * useAiObsAgentTrends — per-agent AI activity trends for the AI-Obs Agent
 * Registry detail panel (Request / Error / Latency p95 / Cost).
 *
 * Sources the shared AI-Obs metrics timeseries endpoint scoped to ONE agent via
 * its slug (the backend `agent_slug` attribution column). Honest empty when the
 * agent has no attributed spans yet (forward-only instrumentation). Honors the
 * global topbar time window + auto-refresh interval.
 */
export function useAiObsAgentTrends(slug: () => string | null | undefined) {
  const appStore = useAppStore();

  const loading = ref(false);
  const buckets = ref<AiObsTimeseriesBucket[]>([]);

  async function load() {
    const agent = (slug() ?? "").trim();
    if (!agent) {
      buckets.value = [];
      return;
    }
    loading.value = true;
    try {
      buckets.value = await aiObsMetricsApi.getTimeseries({
        from: appStore.globalTimeRange.start,
        to: appStore.globalTimeRange.end,
        agent,
      });
    } catch {
      buckets.value = [];
    } finally {
      loading.value = false;
    }
  }

  // Build a [ts, value][] series from the buckets via a value selector.
  function points(pick: (b: AiObsTimeseriesBucket) => number): [number, number][] {
    return buckets.value.map((b) => [b.ts, Number(pick(b)) || 0]);
  }

  // Minimal line option — NO grid/legend/dataZoom/tooltip (TfoChart injects the
  // standard TFO stack + themed tooltip; y-axis formatter derives from `unit`).
  function lineOption(data: [number, number][], colorIdx: number): EChartsOption {
    const color = SERIES_COLORS[colorIdx % SERIES_COLORS.length] as string;
    return {
      xAxis: { type: "time", axisLabel: { color: "#94a3b8", fontSize: 10 } },
      yAxis: {
        type: "value",
        splitLine: { lineStyle: { color: "rgba(148,163,184,0.1)" } },
        axisLabel: { color: "#94a3b8", fontSize: 10 },
      },
      series: [
        {
          type: "line",
          data,
          smooth: true,
          showSymbol: true,
          symbol: "circle",
          symbolSize: 5,
          emphasis: { focus: "series" },
          lineStyle: { width: 2, color },
          itemStyle: { color },
          areaStyle: {
            opacity: 0.85,
            color: {
              type: "linear",
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: `${color}40` },
                { offset: 1, color: `${color}05` },
              ],
            },
          },
        },
      ],
    };
  }

  const requestOption = computed(() => lineOption(points((b) => b.traceCount), 0));
  const errorOption = computed(() =>
    lineOption(points((b) => b.llmErrorCount + b.toolErrorCount), 3),
  );
  const latencyOption = computed(() => lineOption(points((b) => b.latencyP95), 1));
  const costOption = computed(() => lineOption(points((b) => b.costUsd), 2));

  watch(
    [
      slug,
      () => appStore.globalTimeRange.start,
      () => appStore.globalTimeRange.end,
      () => appStore.refreshInterval,
    ],
    () => void load(),
    { immediate: true },
  );

  return { loading, requestOption, errorOption, latencyOption, costOption };
}
