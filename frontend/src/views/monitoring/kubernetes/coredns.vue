<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch } from "vue";
import { kubernetesApi } from "@/api/kubernetes";
import type { CoreDnsMetricsResponse } from "@/api/kubernetes";
import { useAppStore, useKubernetesStore } from "@/store";
import { useI18n } from "vue-i18n";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import K8sFilterSection from "./shared/K8sFilterSection.vue";
import {
  RequestsSection,
  CacheSection,
  ResourcesSection,
} from "./coredns-components";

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

const data = ref<CoreDnsMetricsResponse>({
  healthStatus: 0,
  requestsPerSec: [],
  responsesByRcode: [],
  durationP99: [],
  cacheHitsMisses: [],
  errorRate: [],
  upstreamRequests: [],
  cpuUsage: [],
  memoryUsage: [],
  totalRequestsPerSec: 0,
  cacheHitRatePercent: 0,
  avgDurationMs: 0,
  podCount: 0,
});

async function fetchData() {
  loading.value = true;
  try {
    data.value = await kubernetesApi.getCoreDnsMetrics(
      k8sStore.currentInterval,
    );
  } catch (e) {
    console.error("[CoreDNS] Failed to fetch metrics:", e);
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
const errorRateLatest = computed(() => lastVal(data.value.errorRate));
const upstreamReqLatest = computed(() => lastVal(data.value.upstreamRequests));
const cpuUsageLatest = computed(() => lastVal(data.value.cpuUsage));
</script>

<template>
  <div class="page">
    <!-- Page Header -->
    <TfoPageHeader
      :title="t('monitoring.kubernetes.coredns.title')"
      :subtitle="t('monitoring.kubernetes.coredns.subtitle')"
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
        icon="chart-line"
      />
      <TfoStatCard
        :label="t('monitoring.kubernetes.coredns.cacheHitRate')"
        :value="data.cacheHitRatePercent"
        accent="success"
        icon="data-backup"
      />
      <TfoStatCard
        :label="t('monitoring.kubernetes.coredns.avgDuration')"
        :value="data.avgDurationMs"
        accent="warning"
        icon="timer"
      />
      <TfoStatCard
        :label="t('monitoring.kubernetes.shared.pods')"
        :value="data.podCount"
        accent="info"
        icon="container-software"
      />
      <TfoStatCard
        :label="t('monitoring.kubernetes.coredns.statErrorRate')"
        :value="errorRateLatest"
        accent="error"
        icon="warning-alt"
      />
      <TfoStatCard
        :label="t('monitoring.kubernetes.coredns.statUpstreamReq')"
        :value="upstreamReqLatest"
        accent="info"
        icon="arrow-up-right"
      />
      <TfoStatCard
        :label="t('monitoring.kubernetes.coredns.statCpuUsage')"
        :value="cpuUsageLatest"
        accent="primary"
        icon="chip"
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
      :requests-per-sec="data.requestsPerSec"
      :responses-by-rcode="data.responsesByRcode"
      :upstream-requests="data.upstreamRequests"
      :loading="loading"
    />
    <CacheSection
      :cache-hits-misses="data.cacheHitsMisses"
      :duration-p99="data.durationP99"
      :error-rate="data.errorRate"
      :loading="loading"
    />
    <ResourcesSection
      :cpu-usage="data.cpuUsage"
      :memory-usage="data.memoryUsage"
      :loading="loading"
    />
  </div>
</template>
