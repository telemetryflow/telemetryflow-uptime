<script setup lang="ts">
import { computed, onMounted, onUnmounted, watch } from "vue";
import { useI18n } from "vue-i18n";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import K8sFilterSection from "./shared/K8sFilterSection.vue";
import { useAppStore, useKubernetesStore } from "@/store";
import type { K8sStatCard } from "@/composables/useKubernetesData";
import {
  OverviewSection,
  ResourcesSection,
  KubernetesSection,
  NetworkSection,
  ScalingSection,
} from "./overview-components";

const k8sStore = useKubernetesStore();
const { t } = useI18n();

// ─── Stat cards ───────────────────────────────────────────────────────────────
// Use the store's statCards when populated (mock path). In LIVE mode the backend
// often returns none, so ALWAYS fall back to 8 cards derived from the real
// overview data — the top stat row must never be empty.

const derivedStatCards = computed<K8sStatCard[]>(() => {
  const o = k8sStore.overviewData;
  const cpu = k8sStore.cpuUsagePercentages?.real ?? 0;
  const mem = k8sStore.ramUsagePercentages?.real ?? 0;
  const clusters = k8sStore.getClusters().length;
  return [
    { title: t("monitoring.kubernetes.overview.statNodes"), value: o?.nodes ?? 0, icon: "bare-metal-server", color: "primary" },
    { title: t("monitoring.kubernetes.overview.statNamespaces"), value: o?.namespaces ?? 0, icon: "container-registry", color: "info" },
    { title: t("monitoring.kubernetes.overview.statRunningPods"), value: o?.runningPods ?? 0, icon: "container-software", color: "success" },
    { title: t("monitoring.kubernetes.overview.statServices"), value: o?.services ?? 0, icon: "network-3", color: "info" },
    { title: t("monitoring.kubernetes.overview.statDeployments"), value: o?.deployments ?? 0, icon: "deployment-pattern", color: "primary" },
    { title: t("monitoring.kubernetes.overview.statClusters"), value: clusters, icon: "kubernetes", color: "info" },
    { title: t("monitoring.kubernetes.overview.statCpuUsage"), value: `${cpu.toFixed(1)}%`, icon: "chip", color: cpu >= 85 ? "error" : cpu >= 70 ? "warning" : "success" },
    { title: t("monitoring.kubernetes.overview.statMemoryUsage"), value: `${mem.toFixed(1)}%`, icon: "memory", color: mem >= 85 ? "error" : mem >= 70 ? "warning" : "success" },
  ];
});

const statCards = computed<K8sStatCard[]>(() =>
  k8sStore.statCards.length > 0 ? k8sStore.statCards : derivedStatCards.value,
);

// ─── Lifecycle ────────────────────────────────────────────────────────────────

const appStore = useAppStore();

onMounted(async () => {
  await k8sStore.loadClusters();
  k8sStore.initializeSelection();
  k8sStore.fetchOverview();
});

watch(() => appStore.globalTimeRange, () => { k8sStore.fetchOverview(); }, { deep: true });

// Auto-refresh timer driven by the global refresh interval
let refreshTimer: ReturnType<typeof setInterval> | null = null;
function startRefreshTimer() {
  if (refreshTimer) clearInterval(refreshTimer);
  if (appStore.refreshInterval > 0) {
    refreshTimer = setInterval(() => {
      k8sStore.fetchOverview();
    }, appStore.refreshInterval);
  }
}
onMounted(() => startRefreshTimer());
onUnmounted(() => { if (refreshTimer) clearInterval(refreshTimer); });
watch(() => appStore.refreshInterval, () => startRefreshTimer());

function refreshData() {
  k8sStore.refreshData();
}
function resetFilters() {
  k8sStore.resetAllFilters();
}
</script>

<template>
  <div class="page">
    <!-- Page Header -->
    <TfoPageHeader
      :title="t('monitoring.kubernetes.overview.title')"
      :subtitle="t('monitoring.kubernetes.overview.subtitle')"
    />

    <!-- Stat Cards -->
    <div class="grid grid--stats">
      <TfoStatCard
        v-for="stat in statCards"
        :key="stat.title"
        :label="stat.title"
        :value="stat.value"
        :icon="stat.icon"
        :accent="stat.color"
        :value-color="stat.statusColor"
      />
    </div>

    <!-- Filters Section -->
    <K8sFilterSection
      :fields="['provider', 'region', 'cluster', 'namespace', 'node']"
      @apply="refreshData"
      @reset="resetFilters"
    />

    <!-- Self-contained sections (no chart data props) -->
    <OverviewSection />
    <ResourcesSection />
    <KubernetesSection />
    <ScalingSection />
    <NetworkSection />
  </div>
</template>
