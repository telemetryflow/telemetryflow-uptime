<script setup lang="ts">
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import K8sFilterSection from "./shared/K8sFilterSection.vue";
import { useGatewaysData } from "./useGatewaysData";
import {
  GatewayStatPanels,
  GatewaysListSection,
  HttpRoutesListSection,
  GatewayDetailDrawer,
  HttpRouteDetailDrawer,
} from "./gateways-components";

const {
  t,
  loading,
  gatewayTableData,
  filteredGateways,
  filteredHttpRoutes,
  statPanels,
  refreshData,
  resetFilters,
  showGatewayDrawer,
  selectedGateway,
  openGateway,
  showRouteDrawer,
  selectedRoute,
  openRoute,
} = useGatewaysData();
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('monitoring.kubernetes.gateways.title')"
      :subtitle="t('monitoring.kubernetes.gateways.subtitle')"
    />

    <GatewayStatPanels :panels="statPanels" />

    <K8sFilterSection
      :fields="['provider', 'region', 'cluster', 'namespace']"
      :filtered-count="filteredGateways.length"
      :total-count="gatewayTableData.length"
      @apply="refreshData"
      @reset="resetFilters"
    />

    <GatewaysListSection
      :data="filteredGateways"
      :loading="loading"
      @view="openGateway"
    />

    <HttpRoutesListSection
      :data="filteredHttpRoutes"
      :loading="loading"
      @view="openRoute"
    />

    <GatewayDetailDrawer
      v-model:show="showGatewayDrawer"
      :selected-gateway="selectedGateway"
    />

    <HttpRouteDetailDrawer
      v-model:show="showRouteDrawer"
      :selected-route="selectedRoute"
    />
  </div>
</template>
