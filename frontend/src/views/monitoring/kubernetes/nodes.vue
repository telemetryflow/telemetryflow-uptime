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
  ConditionsSection,
} from "./nodes-components";
import NodeDetailDrawer from "./nodes-components/NodeDetailDrawer.vue";
import { NodeDescribeDrawer } from "@/components/kubernetes";
import { useNodesData } from "./useNodesData";

const {
  k8sStore,
  currentFilterLabel,
  providerOptions,
  regionOptions,
  clusterOptions,
  nodeOptions,
  selectedProvider,
  selectedRegion,
  selectedCluster,
  selectedNodes,
  nodeStats,
  cpuCapacity,
  memoryCapacity,
  nodeTimeSeries,
  cpuByNode,
  memoryByNode,
  diskByNode,
  networkByNode,
  diskPressure,
  memoryPressure,
  pidPressure,
  networkUnavailable,
  sectionInfo,
  nodeColumns,
  filteredTableData,
  showDetailDrawer,
  selectedNode,
  selectedNodeData,
  roleColorMap,
  cpuDisplayValue,
  memoryDisplayValue,
  diskDisplayValue,
  selectedNodeCpuSeries,
  selectedNodeMemorySeries,
  selectedNodeDiskSeries,
  selectedNodeNetworkSeries,
  nodeEvents,
  viewNodeLogs,
  inlineLogsLoading,
  inlineLogsError,
  inlineLogsSearch,
  inlineLogsVisible,
  filteredInlineLogs,
  loadInlineLogs,
  showDescribeDrawer,
  describeNodeId,
  refreshData,
  resetFilters,
} = useNodesData();
const { t } = useI18n();
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('monitoring.kubernetes.nodes.title')"
      :subtitle="t('monitoring.kubernetes.nodes.subtitle')"
    />

    <!-- Stat summary -->
    <div class="grid grid--stats">
      <TfoStatCard
        icon="bare-metal-server"
        accent="primary"
        value-color="#6366f1"
        :label="t('monitoring.kubernetes.nodes.statTotal')"
        :value="nodeStats.total"
      />
      <TfoStatCard
        icon="checkmark-filled"
        accent="success"
        value-color="#22c55e"
        :label="t('monitoring.kubernetes.nodes.statReady')"
        :value="nodeStats.ready"
      />
      <TfoStatCard
        icon="warning-filled"
        accent="error"
        value-color="#ef4444"
        :label="t('monitoring.kubernetes.nodes.statNotReady')"
        :value="nodeStats.notReady"
      />
      <TfoStatCard
        icon="network-3"
        accent="info"
        value-color="#06b6d4"
        :label="t('monitoring.kubernetes.nodes.statWorkers')"
        :value="nodeStats.workers"
      />
    </div>

    <!-- Filters Section -->
    <K8sFilterSection
      :fields="['provider', 'region', 'cluster', 'node']"
      @apply="refreshData"
      @reset="resetFilters"
    />

    <!-- Overview Section -->
    <OverviewSection
      :node-stats="nodeStats"
      :cpu-capacity="cpuCapacity"
      :memory-capacity="memoryCapacity"
      :node-time-series="nodeTimeSeries"
      :badge-count="sectionInfo.overview.count"
      :badge-label="sectionInfo.overview.label"
      :badge-color="sectionInfo.overview.color"
    />

    <!-- Resources Section -->
    <ResourcesSection
      :cpu-by-node="cpuByNode"
      :memory-by-node="memoryByNode"
      :disk-by-node="diskByNode"
      :network-by-node="networkByNode"
      :loading="k8sStore.nodeMetricsLoading"
      :badge-count="sectionInfo.resources.count"
      :badge-label="sectionInfo.resources.label"
      :badge-color="sectionInfo.resources.color"
    />

    <!-- Conditions Section -->
    <ConditionsSection
      :disk-pressure="diskPressure"
      :memory-pressure="memoryPressure"
      :pid-pressure="pidPressure"
      :network-unavailable="networkUnavailable"
      :badge-count="sectionInfo.conditions.count"
      :badge-label="sectionInfo.conditions.label"
      :badge-color="sectionInfo.conditions.color"
    />

    <!-- Node List — datatableId: K8S30001 (standard TfoDataTable toolbar) -->
    <TfoDataTable
      :title="t('monitoring.kubernetes.nodes.listTitle')"
      icon="list"
      :columns="nodeColumns"
      :data="filteredTableData"
      :scroll-x="1420"
      searchable
      :search-placeholder="t('monitoring.kubernetes.nodes.searchPlaceholder')"
      exportable
      export-filename="kubernetes-nodes"
      show-count
      :count-label="sectionInfo.list.label"
    />

    <!-- Node Detail Drawer -->
    <NodeDetailDrawer
      v-model:show="showDetailDrawer"
      v-model:inline-logs-search="inlineLogsSearch"
      :selected-node="selectedNode"
      :selected-node-data="selectedNodeData"
      :role-color-map="roleColorMap"
      :cpu-display-value="cpuDisplayValue"
      :memory-display-value="memoryDisplayValue"
      :disk-display-value="diskDisplayValue"
      :selected-node-cpu-series="selectedNodeCpuSeries"
      :selected-node-memory-series="selectedNodeMemorySeries"
      :selected-node-disk-series="selectedNodeDiskSeries"
      :selected-node-network-series="selectedNodeNetworkSeries"
      :node-events="nodeEvents"
      :inline-logs-visible="inlineLogsVisible"
      :inline-logs-loading="inlineLogsLoading"
      :inline-logs-error="inlineLogsError"
      :filtered-inline-logs="filteredInlineLogs"
      @load-logs="loadInlineLogs"
      @view-logs="viewNodeLogs"
    />

    <!-- Node Full Describe Drawer -->
    <NodeDescribeDrawer
      v-model:show="showDescribeDrawer"
      :cluster-id="k8sStore.selectedClusterId || ''"
      :node-id="describeNodeId"
    />
  </div>
</template>
