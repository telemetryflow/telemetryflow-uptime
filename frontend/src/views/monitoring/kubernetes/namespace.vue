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
  WorkloadsSection,
} from "./namespace-components";
import NamespaceDetailDrawer from "./namespace-components/NamespaceDetailDrawer.vue";
import { useNamespaceData } from "./useNamespaceData";

const {
  currentFilterLabel,
  providerOptions,
  regionOptions,
  clusterOptions,
  namespaceOptions,
  selectedProvider,
  selectedRegion,
  selectedCluster,
  selectedNamespaces,
  namespaceStats,
  cpuQuota,
  memoryQuota,
  namespaceTimeSeries,
  cpuByNamespace,
  memoryByNamespace,
  podsByNamespace,
  resourceQuotaUsage,
  deploymentsByNamespace,
  servicesByNamespace,
  ingressByNamespace,
  configMapsByNamespace,
  sectionInfo,
  namespaceColumns,
  filteredTableData,
  showDetailDrawer,
  selectedNamespace,
  statusColorMap,
  selectedNamespaceCpuSeries,
  selectedNamespaceMemorySeries,
  nsCpuDisplayValue,
  nsMemoryDisplayValue,
  namespaceEvents,
  nsEventsLoading,
  inlineLogsLoading,
  inlineLogsError,
  inlineLogsSearch,
  inlineLogsVisible,
  loadInlineLogs,
  filteredInlineLogs,
  viewNamespaceLogs,
  refreshData,
  resetFilters,
} = useNamespaceData();
const { t } = useI18n();

// Aggregate pod count across the currently filtered namespaces for the stat row.
const totalNamespacePods = computed(() =>
  filteredTableData.value.reduce((sum, ns) => sum + (ns.pods ?? 0), 0),
);
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('monitoring.kubernetes.namespace.title')"
      :subtitle="t('monitoring.kubernetes.namespace.subtitle')"
    />

    <!-- Stat summary -->
    <div class="grid grid--stats">
      <TfoStatCard
        icon="box"
        accent="primary"
        value-color="#6366f1"
        :label="t('monitoring.kubernetes.namespace.statTotal')"
        :value="namespaceStats.total"
      />
      <TfoStatCard
        icon="checkmark-filled"
        accent="success"
        value-color="#22c55e"
        :label="t('monitoring.kubernetes.shared.active')"
        :value="namespaceStats.active"
      />
      <TfoStatCard
        icon="pending"
        accent="warning"
        value-color="#f59e0b"
        :label="t('monitoring.kubernetes.shared.terminating')"
        :value="namespaceStats.terminating"
      />
      <TfoStatCard
        icon="container-software"
        accent="info"
        value-color="#06b6d4"
        :label="t('monitoring.kubernetes.shared.pods')"
        :value="totalNamespacePods"
      />
    </div>

    <!-- Filters Section -->
    <K8sFilterSection
      :fields="['provider', 'region', 'cluster', 'namespace']"
      @apply="refreshData"
      @reset="resetFilters"
    />

    <!-- Overview Section -->
    <OverviewSection
      :namespace-stats="namespaceStats"
      :cpu-quota="cpuQuota"
      :memory-quota="memoryQuota"
      :namespace-time-series="namespaceTimeSeries"
      :badge-count="sectionInfo.overview.count"
      :badge-label="sectionInfo.overview.label"
      :badge-color="sectionInfo.overview.color"
    />

    <!-- Resources Section -->
    <ResourcesSection
      :cpu-by-namespace="cpuByNamespace"
      :memory-by-namespace="memoryByNamespace"
      :pods-by-namespace="podsByNamespace"
      :resource-quota-usage="resourceQuotaUsage"
      :badge-count="sectionInfo.resources.count"
      :badge-label="sectionInfo.resources.label"
      :badge-color="sectionInfo.resources.color"
    />

    <!-- Workloads Section -->
    <WorkloadsSection
      :deployments-by-namespace="deploymentsByNamespace"
      :services-by-namespace="servicesByNamespace"
      :ingress-by-namespace="ingressByNamespace"
      :config-maps-by-namespace="configMapsByNamespace"
      :badge-count="sectionInfo.workloads.count"
      :badge-label="sectionInfo.workloads.label"
      :badge-color="sectionInfo.workloads.color"
    />

    <!-- Namespace List — standard TfoDataTable toolbar -->
    <TfoDataTable
      :title="t('monitoring.kubernetes.namespace.listTitle')"
      icon="list"
      :columns="namespaceColumns"
      :data="filteredTableData"
      :scroll-x="1220"
      searchable
      :search-placeholder="t('monitoring.kubernetes.namespace.searchPlaceholder')"
      exportable
      export-filename="kubernetes-namespaces"
      show-count
      :count-label="sectionInfo.list.label"
    />

    <!-- Namespace Detail Drawer -->
    <NamespaceDetailDrawer
      v-model:show="showDetailDrawer"
      v-model:inline-logs-search="inlineLogsSearch"
      :selected-namespace="selectedNamespace"
      :status-color-map="statusColorMap"
      :ns-cpu-display-value="nsCpuDisplayValue"
      :ns-memory-display-value="nsMemoryDisplayValue"
      :selected-namespace-cpu-series="selectedNamespaceCpuSeries"
      :selected-namespace-memory-series="selectedNamespaceMemorySeries"
      :namespace-events="namespaceEvents"
      :ns-events-loading="nsEventsLoading"
      :inline-logs-visible="inlineLogsVisible"
      :inline-logs-loading="inlineLogsLoading"
      :inline-logs-error="inlineLogsError"
      :filtered-inline-logs="filteredInlineLogs"
      @load-logs="loadInlineLogs"
      @view-logs="viewNamespaceLogs"
    />
  </div>
</template>
