<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from "vue";
import { kubernetesApi } from "@/api/kubernetes";
import type { ApiServerMetricsResponse } from "@/api/kubernetes";
import { useAppStore, useKubernetesStore } from "@/store";
import { useI18n } from "vue-i18n";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import K8sFilterSection from "./shared/K8sFilterSection.vue";
import {
  RequestsSection,
  LatencySection,
  ErrorsSection,
  ResourcesSection,
} from "./api-server-components";

const k8sStore = useKubernetesStore();
const appStore = useAppStore();
const { t } = useI18n();
const loading = ref(false);
const overviewCollapsed = ref(false);

function resetFilters() {
  k8sStore.setProvider("");
  k8sStore.setRegion("");
  k8sStore.setCluster("");
  fetchData();
}

const data = ref<ApiServerMetricsResponse>({
  healthStatus: 0,
  requestsByCode: [],
  requestsByVerb: [],
  latencyByVerb: [],
  latencyByInstance: [],
  errorsByInstance: [],
  errorsByVerb: [],
  workQueue: [],
  cpuUsage: [],
  memoryUsage: [],
  requestsStacked: [],
  totalRequestsPerSec: 0,
  avgLatencyMs: 0,
  errorRatePercent: 0,
  instanceCount: 0,
});

async function fetchData() {
  loading.value = true;
  try {
    data.value = await kubernetesApi.getApiServerMetrics(
      k8sStore.currentInterval,
    );
  } catch (e) {
    console.error("[ApiServer] Failed to fetch metrics:", e);
  } finally {
    loading.value = false;
  }
}

let refreshTimer: ReturnType<typeof setInterval> | null = null;
function startTimer() {
  if (refreshTimer) clearInterval(refreshTimer);
  if (appStore.refreshInterval > 0)
    refreshTimer = setInterval(fetchData, appStore.refreshInterval);
}

onMounted(async () => {
  await k8sStore.loadClusters();
  fetchData();
  startTimer();
});
onUnmounted(() => {
  if (refreshTimer) clearInterval(refreshTimer);
});
watch(() => k8sStore.currentInterval, fetchData);
watch(() => k8sStore.selectedClusterId, fetchData);
watch(() => appStore.refreshInterval, startTimer);

const healthLabel = computed(() =>
  data.value.healthStatus === 1 ? t("monitoring.kubernetes.shared.healthy") : t("monitoring.kubernetes.shared.down"),
);
const healthColor = computed(() =>
  data.value.healthStatus === 1 ? "#22c55e" : "#ef4444",
);
const healthStatColor = computed(() =>
  data.value.healthStatus === 1 ? "success" : ("error" as const),
);

// Latest numeric value from a TimeSeriesPoint[] (first series, last [ts,value]).
function lastVal(series: { data: Array<[number, number]> }[]): number {
  const pts = series?.[0]?.data;
  const v = pts && pts.length > 0 ? pts[pts.length - 1][1] : 0;
  return Math.round((v ?? 0) * 100) / 100;
}
const cpuUsageLatest = computed(() => lastVal(data.value.cpuUsage));
const memoryUsageLatest = computed(() => lastVal(data.value.memoryUsage));
const workQueueLatest = computed(() => lastVal(data.value.workQueue));

// Derived stat values for the extra cards (8→12 standard)
const totalErrors = computed(() => {
  const series = data.value.errorsByInstance ?? [];
  return series.reduce((sum, s) => sum + (s.data?.at(-1)?.[1] ?? 0), 0);
});
const successRate = computed(() => {
  const err = data.value.errorRatePercent ?? 0;
  return `${(100 - err).toFixed(1)}%`;
});
const totalRequests = computed(() => {
  const series = data.value.requestsByCode ?? [];
  return Math.round(series.reduce((sum, s) => sum + (s.data?.at(-1)?.[1] ?? 0), 0));
});
const maxLatency = computed(() => {
  const series = data.value.latencyByInstance ?? [];
  const lasts = series.map((s) => s.data?.at(-1)?.[1] ?? 0);
  return lasts.length ? Math.max(...lasts).toFixed(1) : '0';
});
</script>

<template>
  <div class="page">
    <!-- Page Header -->
    <TfoPageHeader
      :title="t('monitoring.kubernetes.apiServer.title')"
      :subtitle="t('monitoring.kubernetes.apiServer.subtitle')"
    />

    <!-- Overview Section -->
    <div class="grid grid--stats">
      <TfoStatCard
        :label="t('monitoring.kubernetes.shared.health')"
        :value="healthLabel"
        :value-color="healthColor"
        :accent="healthStatColor"
        icon="circle-dash"
      />
      <TfoStatCard
        :label="t('monitoring.kubernetes.shared.requestsPerSec')"
        :value="data.totalRequestsPerSec"
        accent="primary"
        icon="api"
      />
      <TfoStatCard
        :label="t('monitoring.kubernetes.apiServer.avgLatency')"
        :value="data.avgLatencyMs"
        accent="warning"
        icon="timer"
      />
      <TfoStatCard
        :label="t('monitoring.kubernetes.apiServer.errorRate')"
        :value="data.errorRatePercent"
        accent="error"
        icon="warning-alt"
      />
      <TfoStatCard
        :label="t('monitoring.kubernetes.apiServer.instances')"
        :value="data.instanceCount"
        accent="info"
        icon="bare-metal-server"
      />
      <TfoStatCard
        :label="t('monitoring.kubernetes.apiServer.statCpuUsage')"
        :value="cpuUsageLatest"
        accent="primary"
        icon="chip"
      />
      <TfoStatCard
        :label="t('monitoring.kubernetes.apiServer.statMemoryUsage')"
        :value="memoryUsageLatest"
        accent="info"
        icon="memory"
      />
      <TfoStatCard
        :label="t('monitoring.kubernetes.apiServer.statWorkQueue')"
        :value="workQueueLatest"
        accent="warning"
        icon="task"
      />
      <TfoStatCard
        :label="t('monitoring.kubernetes.apiServer.statTotalRequests')"
        :value="totalRequests"
        accent="primary"
        icon="data-share"
      />
      <TfoStatCard
        :label="t('monitoring.kubernetes.apiServer.statSuccessRate')"
        :value="successRate"
        accent="success"
        icon="checkmark-outline"
      />
      <TfoStatCard
        :label="t('monitoring.kubernetes.apiServer.statTotalErrors')"
        :value="totalErrors"
        accent="error"
        icon="close-outline"
      />
      <TfoStatCard
        :label="t('monitoring.kubernetes.apiServer.statMaxLatency')"
        :value="maxLatency"
        accent="info"
        icon="timer"
      />
    </div>

    <!-- Filters Section -->
    <K8sFilterSection
      :fields="['provider', 'region', 'cluster']"
      @apply="fetchData"
      @reset="resetFilters"
    />

    <!-- Feature Sections -->
    <RequestsSection
      :requests-by-code="data.requestsByCode"
      :requests-by-verb="data.requestsByVerb"
      :requests-stacked="data.requestsStacked"
      :loading="loading"
    />
    <LatencySection
      :latency-by-verb="data.latencyByVerb"
      :latency-by-instance="data.latencyByInstance"
      :work-queue="data.workQueue"
      :loading="loading"
    />
    <ErrorsSection
      :errors-by-instance="data.errorsByInstance"
      :errors-by-verb="data.errorsByVerb"
      :loading="loading"
    />
    <ResourcesSection
      :cpu-usage="data.cpuUsage"
      :memory-usage="data.memoryUsage"
      :loading="loading"
    />
  </div>
</template>
