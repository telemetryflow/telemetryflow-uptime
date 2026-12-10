<script setup lang="ts">
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { useI18n } from "vue-i18n";
import K8sFilterSection from "./shared/K8sFilterSection.vue";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import {
  OverviewSection,
  ReplicasSection,
  DeploymentDetailDrawer,
} from "./deployment-components";
import { useDeploymentData } from "./useDeploymentData";

const {
  currentFilterLabel,
  providerOptions,
  regionOptions,
  clusterOptions,
  namespaceOptions,
  deploymentOptions,
  deploymentStatPanels,
  selectedProvider,
  selectedRegion,
  selectedCluster,
  selectedNamespaces,
  selectedDeployments,
  deploymentStats,
  deploymentTimeSeries,
  desiredReplicas,
  availableReplicas,
  unavailableReplicas,
  updatedReplicas,
  sectionInfo,
  deploymentColumns,
  filteredTableData,
  showDetailDrawer,
  selectedDeployment,
  strategyColorMap,
  selectedDeploymentDesiredSeries,
  selectedDeploymentAvailableSeries,
  selectedDeploymentCpuSeries,
  deploymentEvents,
  viewDeploymentLogs,
  inlineLogsLoading,
  inlineLogsError,
  inlineLogsSearch,
  inlineLogsVisible,
  filteredInlineLogs,
  loadInlineLogs,
  refreshData,
  resetFilters,
} = useDeploymentData();
const { t } = useI18n();
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('monitoring.kubernetes.deployment.title')"
      :subtitle="t('monitoring.kubernetes.deployment.subtitle')"
    />

    <!-- Stat Panels (8 cards) — MANDATORY, before the filter -->
    <div class="grid grid--stats">
      <TfoStatCard
        v-for="sp in deploymentStatPanels"
        :key="sp.label"
        :label="sp.label"
        :value="sp.value"
        :icon="sp.icon"
        :accent="sp.accent"
      />
    </div>

    <!-- Filters Section -->
    <K8sFilterSection
      :fields="['provider', 'region', 'cluster', 'namespace', 'deployment']"
      @apply="refreshData"
      @reset="resetFilters"
    />

    <!-- Overview Section -->
    <OverviewSection
      :deployment-stats="deploymentStats"
      :deployment-time-series="deploymentTimeSeries"
      :badge-count="sectionInfo.overview.count"
      :badge-label="sectionInfo.overview.label"
      :badge-color="sectionInfo.overview.color"
    />

    <!-- Replicas Section -->
    <ReplicasSection
      :desired-replicas="desiredReplicas"
      :available-replicas="availableReplicas"
      :unavailable-replicas="unavailableReplicas"
      :updated-replicas="updatedReplicas"
      :badge-count="sectionInfo.replicas.count"
      :badge-label="sectionInfo.replicas.label"
      :badge-color="sectionInfo.replicas.color"
    />

    <!-- Deployment List Section -->
    <!-- Deployment List — standard TfoDataTable toolbar -->
    <TfoDataTable
      :title="t('monitoring.kubernetes.deployment.listTitle')"
      icon="list"
      :columns="(deploymentColumns as any)"
      :data="filteredTableData"
      :scroll-x="1310"
      searchable
      :search-placeholder="t('monitoring.kubernetes.deployment.searchPlaceholder')"
      exportable
      export-filename="kubernetes-deployments"
      show-count
      :count-label="sectionInfo.list.label"
    />

    <!-- Deployment Detail Drawer -->
    <DeploymentDetailDrawer
      v-model:show="showDetailDrawer"
      v-model:inline-logs-search="inlineLogsSearch"
      :selected-deployment="selectedDeployment"
      :strategy-color-map="strategyColorMap"
      :selected-deployment-desired-series="selectedDeploymentDesiredSeries"
      :selected-deployment-available-series="selectedDeploymentAvailableSeries"
      :selected-deployment-cpu-series="selectedDeploymentCpuSeries"
      :deployment-events="deploymentEvents"
      :inline-logs-visible="inlineLogsVisible"
      :inline-logs-loading="inlineLogsLoading"
      :inline-logs-error="inlineLogsError"
      :filtered-inline-logs="filteredInlineLogs"
      @load-logs="loadInlineLogs"
      @view-logs="viewDeploymentLogs"
    />
  </div>
</template>
