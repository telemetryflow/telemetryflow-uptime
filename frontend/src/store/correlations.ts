/**
 * Correlations store
 */

import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { correlationsApi } from "@/api/correlations";
import type { CorrelationStatsResponse } from "@/api/correlations";
import type { TraceSummary } from "@/types";

export const useCorrelationsStore = defineStore("correlations", () => {
  // State
  const timelineTraces = ref<TraceSummary[]>([]);
  const stats = ref<CorrelationStatsResponse>({
    totalSignals: 0,
    correlatedTraces: 0,
    errorCorrelations: 0,
    avgResponseTime: 0,
  });
  const previousStats = ref<CorrelationStatsResponse>({
    totalSignals: 0,
    correlatedTraces: 0,
    errorCorrelations: 0,
    avgResponseTime: 0,
  });
  const loading = ref(false);
  const error = ref<string | null>(null);

  // Getters
  const hasData = computed(() => timelineTraces.value.length > 0);

  // Actions
  async function fetchTimeline(
    start: number,
    end: number,
    serviceName?: string,
    limit?: number,
  ) {
    try {
      loading.value = true;
      error.value = null;
      timelineTraces.value = await correlationsApi.getTimeline(
        start,
        end,
        serviceName,
        limit,
      );
    } catch (e) {
      error.value =
        e instanceof Error ? e.message : "Failed to fetch timeline";
    } finally {
      loading.value = false;
    }
  }

  async function fetchStats(start: number, end: number) {
    try {
      // Fetch current and previous period in parallel for real trend comparison
      const duration = end - start;
      const [current, previous] = await Promise.allSettled([
        correlationsApi.getStats(start, end),
        correlationsApi.getStats(start - duration, start),
      ]);

      if (current.status === "fulfilled") stats.value = current.value;
      if (previous.status === "fulfilled")
        previousStats.value = previous.value;
    } catch (e) {
      console.error("Failed to fetch correlation stats:", e);
    }
  }

  async function fetchAll(start: number, end: number) {
    await Promise.allSettled([
      fetchStats(start, end),
      fetchTimeline(start, end),
    ]);
  }

  function clearAll() {
    timelineTraces.value = [];
    stats.value = {
      totalSignals: 0,
      correlatedTraces: 0,
      errorCorrelations: 0,
      avgResponseTime: 0,
    };
    previousStats.value = {
      totalSignals: 0,
      correlatedTraces: 0,
      errorCorrelations: 0,
      avgResponseTime: 0,
    };
    error.value = null;
  }

  return {
    // State
    timelineTraces,
    stats,
    previousStats,
    loading,
    error,
    // Getters
    hasData,
    // Actions
    fetchTimeline,
    fetchStats,
    fetchAll,
    clearAll,
  };
});
