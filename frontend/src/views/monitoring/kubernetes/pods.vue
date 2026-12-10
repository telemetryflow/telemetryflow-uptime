<script setup lang="ts">
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { useI18n } from "vue-i18n";
import { TfoStatCard } from "@/platform";
import K8sFilterSection from "./shared/K8sFilterSection.vue";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import {
  OverviewSection,
  ResourcesSection,
  HealthSection,
  PodHoneycombSection,
} from "./pods-components";
import PodDetailDrawer from "./pods-components/PodDetailDrawer.vue";
import { PodDescribeDrawer } from "@/components/kubernetes";
import { usePodsData } from "./usePodsData";

const {
  k8sStore,
  currentFilterLabel,
  providerOptions,
  regionOptions,
  clusterOptions,
  nodeOptions,
  namespaceOptions,
  podOptions,
  selectedProvider,
  selectedRegion,
  selectedCluster,
  selectedNamespaces,
  selectedNodes,
  selectedPods,
  podStats,
  podHealth,
  podTimeSeries,
  cpuUsageByPod,
  memoryUsageByPod,
  cpuThrottled,
  memoryWorkingSet,
  restartsByPod,
  oomKilledPods,
  podsByQoS,
  containerStatus,
  sectionInfo,
  podColumns,
  filteredTableData,
  handleViewDetails,
  showDetailDrawer,
  selectedPod,
  statusColorMap,
  qosColorMap,
  selectedPodCpuSeries,
  selectedPodMemorySeries,
  selectedPodDiskSeries,
  selectedPodNetworkSeries,
  podCpuDisplayValue,
  podMemoryDisplayValue,
  podStorageDisplayValue,
  podNetworkDisplayValue,
  podEvents,
  podLogsLoading,
  podLogsError,
  podLogsSearch,
  podLogsVisible,
  viewPodLogs,
  filteredPodLogs,
  navigateToFullPodLogs,
  showDescribeDrawer,
  describePodId,
  refreshData,
  resetFilters,
  podsLoading,
} = usePodsData();
const { t } = useI18n();

// Honeycomb hex click → open the same Pod Details drawer as the table's view action.
function onHoneycombPodClick(key: string) {
  const row = filteredTableData.value.find((p) => (p.key || p.name) === key);
  if (row) void handleViewDetails(row);
}
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('monitoring.kubernetes.pods.title')"
      :subtitle="t('monitoring.kubernetes.pods.subtitle')"
    />

    <!-- Stat summary -->
    <div class="grid grid--stats">
      <TfoStatCard
        icon="container-software"
        accent="primary"
        value-color="#6366f1"
        :label="t('monitoring.kubernetes.pods.statTotal')"
        :value="podStats.total"
      />
      <TfoStatCard
        icon="checkmark-filled"
        accent="success"
        value-color="#22c55e"
        :label="t('monitoring.kubernetes.shared.running')"
        :value="podStats.running"
      />
      <TfoStatCard
        icon="pending"
        accent="warning"
        value-color="#f59e0b"
        :label="t('monitoring.kubernetes.shared.pending')"
        :value="podStats.pending"
      />
      <TfoStatCard
        icon="warning-filled"
        accent="error"
        value-color="#ef4444"
        :label="t('monitoring.kubernetes.shared.failed')"
        :value="podStats.failed"
      />
    </div>

    <!-- Filters Section -->
    <K8sFilterSection
      :fields="['provider', 'region', 'cluster', 'namespace', 'pod']"
      @apply="refreshData"
      @reset="resetFilters"
    />

    <!-- Honeycomb Pod Map (Regions → Clusters → Namespaces) — after the filter -->
    <PodHoneycombSection
      :pods="filteredTableData"
      :region-label="currentFilterLabel.regionName"
      :cluster-label="currentFilterLabel.clusterName"
      @pod-click="onHoneycombPodClick"
    />

    <!-- Overview Section -->
    <OverviewSection
      :loading="podsLoading"
      :pod-stats="podStats"
      :pod-health="podHealth"
      :pod-time-series="podTimeSeries"
      :badge-count="sectionInfo.overview.count"
      :badge-label="sectionInfo.overview.label"
      :badge-color="sectionInfo.overview.color"
    />

    <!-- Resources Section -->
    <ResourcesSection
      :loading="podsLoading"
      :cpu-usage-by-pod="cpuUsageByPod"
      :memory-usage-by-pod="memoryUsageByPod"
      :cpu-throttled="cpuThrottled"
      :memory-working-set="memoryWorkingSet"
      :badge-count="sectionInfo.resources.count"
      :badge-label="sectionInfo.resources.label"
      :badge-color="sectionInfo.resources.color"
    />

    <!-- Health Section -->
    <HealthSection
      :loading="podsLoading"
      :restarts-by-pod="restartsByPod"
      :oom-killed-pods="oomKilledPods"
      :pods-by-qo-s="podsByQoS"
      :container-status="containerStatus"
      :badge-count="sectionInfo.health.count"
      :badge-label="sectionInfo.health.label"
      :badge-color="sectionInfo.health.color"
    />

    <!-- Pod List — standard TfoDataTable toolbar -->
    <TfoDataTable
      :title="t('monitoring.kubernetes.pods.listTitle')"
      icon="list"
      :columns="podColumns"
      :data="filteredTableData"
      :scroll-x="1390"
      searchable
      :search-placeholder="t('monitoring.kubernetes.pods.searchPlaceholder')"
      exportable
      export-filename="kubernetes-pods"
      show-count
      :count-label="sectionInfo.list.label"
    />

    <!-- Pod Detail Drawer -->
    <PodDetailDrawer
      v-model:show="showDetailDrawer"
      v-model:pod-logs-search="podLogsSearch"
      :selected-pod="selectedPod"
      :status-color-map="statusColorMap"
      :qos-color-map="qosColorMap"
      :pod-cpu-display-value="podCpuDisplayValue"
      :pod-memory-display-value="podMemoryDisplayValue"
      :pod-storage-display-value="podStorageDisplayValue"
      :pod-network-display-value="podNetworkDisplayValue"
      :selected-pod-cpu-series="selectedPodCpuSeries"
      :selected-pod-memory-series="selectedPodMemorySeries"
      :selected-pod-disk-series="selectedPodDiskSeries"
      :selected-pod-network-series="selectedPodNetworkSeries"
      :pod-events="podEvents"
      :pod-logs-visible="podLogsVisible"
      :pod-logs-loading="podLogsLoading"
      :pod-logs-error="podLogsError"
      :filtered-pod-logs="filteredPodLogs"
      @view-logs="viewPodLogs"
      @navigate-logs="navigateToFullPodLogs"
    />

    <!-- Pod Full Describe Drawer (from backend API with events) -->
    <PodDescribeDrawer
      v-model:show="showDescribeDrawer"
      :cluster-id="k8sStore.selectedClusterId || ''"
      :pod-id="describePodId"
    />
  </div>
</template>
