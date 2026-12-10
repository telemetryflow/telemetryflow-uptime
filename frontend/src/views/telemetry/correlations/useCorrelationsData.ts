import { ref, computed, onMounted, onUnmounted, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useLogsStore, useTracesStore, useExemplarsStore, useAppStore, useCorrelationsStore } from "@/store";
import { useMetricsStore } from "@/store/metrics";
import { calculateTrend, buildTrendConfig } from "@/utils";
import {
  useStatPanelsFromRegistry,
  type StatPanelTrendInfo,
} from "@/composables/useStatPanelsFromRegistry";
import { config } from "@/config";

export function useCorrelationsData() {
  const { t } = useI18n();
  const appStore = useAppStore();
  const metricsStore = useMetricsStore();
  const logsStore = useLogsStore();
  const tracesStore = useTracesStore();
  const exemplarsStore = useExemplarsStore();
  const correlationsStore = useCorrelationsStore();

  const correlationMode = ref<"time" | "trace">("time");

  async function fetchStoreData() {
    const { start, end } = appStore.globalTimeRange;
    await Promise.all([
      correlationsStore.fetchAll(start, end),
      logsStore.fetchLogs({ start, end, limit: config.limitData }),
      tracesStore.fetchTraces({ start, end, limit: config.limitData }),
      exemplarsStore.fetchExemplars(start, end),
    ]);
  }

  let refreshTimer: ReturnType<typeof setInterval> | null = null;

  function startTimer() {
    if (refreshTimer) clearInterval(refreshTimer);
    if (appStore.refreshInterval > 0) {
      refreshTimer = setInterval(fetchStoreData, appStore.refreshInterval);
    }
  }

  onMounted(async () => {
    await Promise.all([fetchStoreData(), metricsStore.fetchMetricNames()]);
    startTimer();
  });

  onUnmounted(() => {
    if (refreshTimer) clearInterval(refreshTimer);
  });

  watch(() => appStore.globalTimeRange, () => fetchStoreData());
  watch(() => appStore.refreshInterval, () => startTimer());

  function toTrendInfo(raw: number): StatPanelTrendInfo {
    const cfg = buildTrendConfig(raw);
    return {
      trend: cfg.direction,
      trendValue: cfg.value,
      trendSuffix: cfg.suffix,
    };
  }

  const correlatedTracesTrend = computed(() =>
    calculateTrend(
      correlationsStore.stats.correlatedTraces,
      correlationsStore.previousStats.correlatedTraces,
    ),
  );
  const errorCorrelationsTrend = computed(() =>
    calculateTrend(
      correlationsStore.stats.errorCorrelations,
      correlationsStore.previousStats.errorCorrelations,
    ),
  );
  const avgResponseTrend = computed(() =>
    calculateTrend(
      correlationsStore.stats.avgResponseTime,
      correlationsStore.previousStats.avgResponseTime,
    ),
  );

  const statCards = useStatPanelsFromRegistry(
    ["COR20001", "COR20002", "COR20003", "COR20004"],
    {
      COR20001: computed(() => correlationsStore.stats.totalSignals),
      COR20002: computed(() => correlationsStore.stats.correlatedTraces),
      COR20003: computed(() => correlationsStore.stats.errorCorrelations),
      COR20004: computed(() => correlationsStore.stats.avgResponseTime),
    },
    {
      COR20002: computed(() => toTrendInfo(correlatedTracesTrend.value)),
      COR20003: computed(() => toTrendInfo(errorCorrelationsTrend.value)),
      COR20004: computed(() => toTrendInfo(avgResponseTrend.value)),
    },
    { sizeOverride: "default" },
  );

  const signalCounts = computed(() => ({
    metrics: metricsStore.metricNames.length,
    logs: logsStore.logs.length,
    traces: tracesStore.traces.length,
    exemplars: exemplarsStore.exemplars.length,
  }));

  return {
    t,
    correlationMode,
    statCards,
    signalCounts,
  };
}
