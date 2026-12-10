<script setup lang="ts">
import { useI18n } from "vue-i18n";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import { TfoStatCard } from "@/platform";
import K8sFilterSection from "./shared/K8sFilterSection.vue";
import { OverviewSection, StorageSection } from "./pv-components";
import PvDetailDrawer from "./pv-components/PvDetailDrawer.vue";
import { usePvData } from "./usePvData";

const {
  pvStats,
  capacity,
  pvTimeSeries,
  storageByClass,
  capacityByClass,
  usageByNamespace,
  inodesMetrics,
  sectionInfo,
  pvColumns,
  filteredTableData,
  showDetailDrawer,
  selectedPV,
  statusColorMap,
  reclaimColorMap,
  capacityDisplayValue,
  inodesDisplayValue,
  availableDisplayValue,
  selectedPVCapacitySeries,
  selectedPVInodesSeries,
  selectedPVAvailableSeries,
  pvEvents,
  pvEventsLoading,
  viewFullLogs,
  inlineLogsLoading,
  inlineLogsError,
  inlineLogsSearch,
  inlineLogsVisible,
  filteredInlineLogs,
  loadInlineLogs,
  refreshData,
  resetFilters,
} = usePvData();
const { t } = useI18n();
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('monitoring.kubernetes.pv.title')"
      :subtitle="t('monitoring.kubernetes.pv.subtitle')"
    />

    <!-- Stat Panel Row (8 cards) — PV status + PVC summary from real data -->
    <div class="grid grid--stats">
      <TfoStatCard icon="carbon:volume-block-storage" accent="primary" :label="t('monitoring.kubernetes.pv.stat.totalPv')" :value="pvStats.totalPV" />
      <TfoStatCard icon="carbon:checkmark-filled" accent="success" value-color="#16a34a" :label="t('monitoring.kubernetes.shared.bound')" :value="pvStats.bound" />
      <TfoStatCard icon="carbon:circle-dash" accent="info" value-color="#3b82f6" :label="t('monitoring.kubernetes.shared.available')" :value="pvStats.available" />
      <TfoStatCard icon="carbon:reset" accent="warning" value-color="#f59e0b" :label="t('monitoring.kubernetes.shared.released')" :value="pvStats.released" />
      <TfoStatCard icon="carbon:warning-hex" accent="error" :value-color="pvStats.failed > 0 ? '#dc2626' : undefined" :label="t('monitoring.kubernetes.shared.failed')" :value="pvStats.failed" />
      <TfoStatCard icon="carbon:data-volume" accent="primary" :label="t('monitoring.kubernetes.pv.stat.totalPvc')" :value="pvStats.totalPVC" />
      <TfoStatCard icon="carbon:checkmark" accent="success" value-color="#16a34a" :label="t('monitoring.kubernetes.pv.stat.pvcBound')" :value="pvStats.pvcBound" />
      <TfoStatCard icon="carbon:time" accent="warning" value-color="#f59e0b" :label="t('monitoring.kubernetes.pv.stat.pvcPending')" :value="pvStats.pvcPending" />
    </div>

    <!-- Filters Section -->
    <K8sFilterSection
      :fields="['provider', 'region', 'cluster', 'namespace', 'pod']"
      @apply="refreshData"
      @reset="resetFilters"
    />

    <!-- Overview Section -->
    <OverviewSection
      :pv-stats="pvStats"
      :capacity="capacity"
      :pv-time-series="pvTimeSeries"
      :badge-count="sectionInfo.overview.count"
      :badge-label="sectionInfo.overview.label"
      :badge-color="sectionInfo.overview.color"
    />

    <!-- Storage Section -->
    <StorageSection
      :storage-by-class="storageByClass"
      :capacity-by-class="capacityByClass"
      :usage-by-namespace="usageByNamespace"
      :inodes-metrics="inodesMetrics"
      :badge-count="sectionInfo.storage.count"
      :badge-label="sectionInfo.storage.label"
      :badge-color="sectionInfo.storage.color"
    />

    <!-- PV List — standard TfoDataTable toolbar -->
    <TfoDataTable
      :title="t('monitoring.kubernetes.pv.listTitle')"
      icon="list"
      :columns="(pvColumns as any)"
      :data="filteredTableData"
      :scroll-x="1280"
      searchable
      :search-placeholder="t('monitoring.kubernetes.pv.searchPlaceholder')"
      exportable
      export-filename="kubernetes-pv"
      show-count
      :count-label="sectionInfo.list.label"
    />

    <!-- PV Detail Drawer -->
    <PvDetailDrawer
      v-model:show="showDetailDrawer"
      v-model:inline-logs-search="inlineLogsSearch"
      :selected-p-v="selectedPV"
      :status-color-map="statusColorMap"
      :reclaim-color-map="reclaimColorMap"
      :capacity-display-value="capacityDisplayValue"
      :inodes-display-value="inodesDisplayValue"
      :available-display-value="availableDisplayValue"
      :selected-p-v-capacity-series="selectedPVCapacitySeries"
      :selected-p-v-inodes-series="selectedPVInodesSeries"
      :selected-p-v-available-series="selectedPVAvailableSeries"
      :pv-events="pvEvents"
      :pv-events-loading="pvEventsLoading"
      :inline-logs-visible="inlineLogsVisible"
      :inline-logs-loading="inlineLogsLoading"
      :inline-logs-error="inlineLogsError"
      :filtered-inline-logs="filteredInlineLogs"
      @load-logs="loadInlineLogs"
      @view-logs="viewFullLogs"
    />
  </div>
</template>
