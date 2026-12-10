<script setup lang="ts">
// Service Map Dependency Graph (UI-unification Wave 1) — thin orchestrator.
// Mirrors the K8s topology/traffic decomposition: all state/data logic lives in
// useServiceMapData; each section is a self-contained component. Mandatory stat
// row FIRST after the page header. Reuses the shared TfoNodeGraph.
import { useI18n } from "vue-i18n";
import { TfoPageHeader } from "@/platform";
import {
  ServiceMapStatPanels,
  ServiceMapControls,
  ServiceMapGraphSection,
  ServiceMapDetailDrawer,
  useServiceMapData,
} from "./dependency-graph-components";

const { t } = useI18n();

const {
  filterSearch,
  filterType,
  filterEnvironment,
  filterNamespace,
  filterStatus,
  statusOptions,
  typeOptions,
  environmentOptions,
  namespaceOptions,
  loading,
  services,
  filteredServices,
  graphNodes,
  graphEdges,
  stats,
  selectedService,
  serviceMetrics,
  metricsLoading,
  upstreamServices,
  downstreamServices,
  openService,
  load,
} = useServiceMapData();
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('monitoring.serviceMap.dg.title')"
      :subtitle="t('monitoring.serviceMap.dg.subtitle')"
      icon="carbon:network-3"
    />

    <!-- Mandatory stat row FIRST (8 cards, real data) -->
    <ServiceMapStatPanels :stats="stats" />

    <ServiceMapControls
      :filter-search="filterSearch"
      :filter-status="filterStatus"
      :filter-type="filterType"
      :filter-namespace="filterNamespace"
      :filter-environment="filterEnvironment"
      :status-options="statusOptions"
      :type-options="typeOptions"
      :namespace-options="namespaceOptions"
      :environment-options="environmentOptions"
      :count="filteredServices.length"
      :total="services.length"
      :loading="loading"
      @update:filter-search="(v) => (filterSearch = v)"
      @update:filter-status="(v) => (filterStatus = v)"
      @update:filter-type="(v) => (filterType = v)"
      @update:filter-namespace="(v) => (filterNamespace = v)"
      @update:filter-environment="(v) => (filterEnvironment = v)"
      @apply="() => load()"
      @refresh="() => load()"
    />

    <ServiceMapGraphSection
      :nodes="graphNodes"
      :edges="graphEdges"
      :loading="loading"
      @node-click="openService"
    />

    <ServiceMapDetailDrawer
      :service="selectedService"
      :metrics="serviceMetrics"
      :loading="metricsLoading"
      :upstream="upstreamServices"
      :downstream="downstreamServices"
    />
  </div>
</template>
