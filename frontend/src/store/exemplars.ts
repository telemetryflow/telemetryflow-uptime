/**
 * Exemplars store
 */

import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { exemplarsApi } from "@/api";
import { config } from "@/config";
import type {
  Exemplar,
  ExemplarCorrelation,
  MetricExemplarSeries,
} from "@/types";

const MAX_STREAMING_EXEMPLARS = 500;

export const useExemplarsStore = defineStore("exemplars", () => {
  // State
  const exemplars = ref<Exemplar[]>([]);
  const streamingExemplars = ref<Exemplar[]>([]);
  const groupedExemplars = ref<MetricExemplarSeries[]>([]);
  const selectedExemplar = ref<Exemplar | null>(null);
  const correlation = ref<ExemplarCorrelation | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);
  const selectedMetric = ref<string>("");

  // Getters
  const hasExemplars = computed(() => exemplars.value.length > 0);

  const filteredExemplars = computed(() => {
    if (!selectedMetric.value) return exemplars.value;
    return exemplars.value.filter((e) => e.metricName === selectedMetric.value);
  });

  const metricNames = computed(() => {
    const names = new Set(exemplars.value.map((e) => e.metricName));
    return Array.from(names).sort();
  });

  const recentExemplars = computed(() => streamingExemplars.value.slice(0, 50));

  const exemplarsByMetric = computed(() => {
    const grouped: Record<string, Exemplar[]> = {};
    exemplars.value.forEach((e) => {
      if (!grouped[e.metricName]) {
        grouped[e.metricName] = [];
      }
      grouped[e.metricName].push(e);
    });
    return grouped;
  });

  // Actions
  async function fetchExemplars(
    start: number,
    end: number,
    metricName?: string,
  ) {
    try {
      loading.value = true;
      error.value = null;
      const result = await exemplarsApi.query({
        metricName,
        start,
        end,
        limit: config.limitData,
      });

      if (result.status === "error") {
        error.value = result.error || "Failed to fetch exemplars";
      } else {
        exemplars.value = result.data;
      }
    } catch (e) {
      error.value =
        e instanceof Error ? e.message : "Failed to fetch exemplars";
    } finally {
      loading.value = false;
    }
  }

  async function fetchByMetric(metricName: string, start: number, end: number) {
    try {
      loading.value = true;
      error.value = null;
      selectedMetric.value = metricName;
      exemplars.value = await exemplarsApi.getByMetric(metricName, start, end);
    } catch (e) {
      error.value =
        e instanceof Error ? e.message : "Failed to fetch exemplars";
    } finally {
      loading.value = false;
    }
  }

  async function fetchByTraceId(traceId: string) {
    try {
      loading.value = true;
      error.value = null;
      exemplars.value = await exemplarsApi.getByTraceId(traceId);
    } catch (e) {
      error.value =
        e instanceof Error ? e.message : "Failed to fetch exemplars";
    } finally {
      loading.value = false;
    }
  }

  async function fetchGrouped(start: number, end: number) {
    try {
      loading.value = true;
      groupedExemplars.value = await exemplarsApi.getGroupedByMetric(
        start,
        end,
      );
    } catch (e) {
      console.error("Failed to fetch grouped exemplars:", e);
    } finally {
      loading.value = false;
    }
  }

  async function fetchCorrelation(exemplarId: string) {
    try {
      loading.value = true;
      correlation.value = await exemplarsApi.getWithCorrelation(exemplarId);
    } catch (e) {
      console.error("Failed to fetch correlation:", e);
      correlation.value = null;
    } finally {
      loading.value = false;
    }
  }

  async function fetchRecent(limit: number = 50) {
    try {
      loading.value = true;
      error.value = null;
      exemplars.value = await exemplarsApi.getRecent(limit);
    } catch (e) {
      error.value =
        e instanceof Error ? e.message : "Failed to fetch recent exemplars";
    } finally {
      loading.value = false;
    }
  }

  function addStreamingExemplar(exemplar: Exemplar) {
    streamingExemplars.value.unshift(exemplar);
    if (streamingExemplars.value.length > MAX_STREAMING_EXEMPLARS) {
      streamingExemplars.value.pop();
    }
  }

  function selectExemplar(exemplar: Exemplar | null) {
    selectedExemplar.value = exemplar;
    if (exemplar) {
      fetchCorrelation(exemplar.id);
    } else {
      correlation.value = null;
    }
  }

  function setMetricFilter(metric: string) {
    selectedMetric.value = metric;
  }

  function clearExemplars() {
    exemplars.value = [];
    streamingExemplars.value = [];
    groupedExemplars.value = [];
    selectedExemplar.value = null;
    correlation.value = null;
    error.value = null;
  }

  return {
    // State
    exemplars,
    streamingExemplars,
    groupedExemplars,
    selectedExemplar,
    correlation,
    loading,
    error,
    selectedMetric,
    // Getters
    hasExemplars,
    filteredExemplars,
    metricNames,
    recentExemplars,
    exemplarsByMetric,
    // Actions
    fetchExemplars,
    fetchByMetric,
    fetchByTraceId,
    fetchGrouped,
    fetchCorrelation,
    fetchRecent,
    addStreamingExemplar,
    selectExemplar,
    setMetricFilter,
    clearExemplars,
  };
});
