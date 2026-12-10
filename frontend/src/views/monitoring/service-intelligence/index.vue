<script setup lang="ts">
/**
 * Service Intelligence — Phase 1 (Discover Services).
 *
 * Thin orchestrator: 6-tab shell (TfoSegmentedControl) where only the
 * "discover" tab is implemented in Phase 1; the other five render a
 * "coming in a later phase" placeholder. All state/fetch/filter logic lives in
 * useServiceIntelligence.
 */
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import { TfoSegmentedControl, TfoEmptyState, TfoSectionCard } from "@/platform";
import type { TfoSegmentOption } from "@/platform";
import {
  SinStatPanels,
  SinServiceFilters,
  SinServiceListSection,
  SinServiceDetailPanel,
  SinSloSlaDetailPanel,
  SinResourcesSection,
  SinRedUseSection,
  SinCorrelationSection,
  SinNetworkSection,
  SinBackendsSection,
} from "./components";
import SinDiscoverCharts from "./components/SinDiscoverCharts.vue";
import { useServiceIntelligence } from "./useServiceIntelligence";
import type { ServiceNode } from "@/api/service-intelligence";

const { t } = useI18n();

// Canonical 6-phase tab set: Discover | Resources | RED/USE | Correlation |
// Network | Backends. Discover + Resources are implemented; the rest render a
// "coming in a later phase" placeholder.
type SinTab =
  | "discover"
  | "resources"
  | "redUse"
  | "correlation"
  | "network"
  | "backends";
const activeTab = ref<SinTab>("discover");

const tabOptions = computed<TfoSegmentOption[]>(() => [
  { value: "discover", label: t("monitoring.serviceIntelligence.tab.discover"), icon: "carbon:search" },
  { value: "resources", label: t("monitoring.serviceIntelligence.tab.resources"), icon: "carbon:container-services" },
  { value: "redUse", label: t("monitoring.serviceIntelligence.tab.redUse"), icon: "carbon:meter" },
  { value: "correlation", label: t("monitoring.serviceIntelligence.tab.correlation"), icon: "carbon:chart-relationship" },
  { value: "network", label: t("monitoring.serviceIntelligence.tab.network"), icon: "carbon:network-4" },
  { value: "backends", label: t("monitoring.serviceIntelligence.tab.backends"), icon: "carbon:data-base" },
]);

const {
  loading,
  services,
  searchQuery,
  filterStatus,
  filterType,
  filterNamespace,
  filterEnvironment,
  selectedService,
  showDetailPanel,
  filteredServices,
  stats,
  servicesWithTraces,
  avgP99Latency,
  statusOptions,
  typeOptions,
  namespaceOptions,
  environmentOptions,
  dependencyCount,
  isInfra,
  fetchServices,
  openDetail,
  // slo/sla panel (TODO-07.5)
  showSloPanel,
  sloService,
  sloSli,
  sloLoading,
  openSlo,
  // resources (Phase 2)
  resourcesLoading,
  resources,
  resourceTrends,
  resourceStat,
  selectedResourceService,
  fetchResources,
  // red/use (Phase 3)
  redUseLoading,
  redSummary,
  redTimeSeries,
  topEndpoints,
  selectedRedUseService,
  fetchRedUse,
  // correlation (Phase 4)
  correlationLoading,
  correlationGraph,
  correlationLogs,
  correlationStat,
  selectedCorrelationService,
  fetchCorrelations,
  // network (Phase 5)
  networkLoading,
  networkGraph,
  networkFlows,
  networkStat,
  selectedNetworkService,
  fetchNetwork,
  // backends (Phase 6)
  backendsLoading,
  backends,
  backendStat,
  selectedBackendService,
  fetchBackends,
} = useServiceIntelligence();

// When the Resources tab opens, default to the currently-selected service (if
// any) and load its resources. Selecting another service in the tab re-fetches.
watch(activeTab, (tab) => {
  if (tab === "resources") {
    if (!selectedResourceService.value) {
      const initial = selectedService.value ?? filteredServices.value[0] ?? null;
      if (initial) fetchResources(initial);
    }
    return;
  }
  if (tab === "redUse") {
    if (!selectedRedUseService.value) {
      const initial = selectedService.value ?? filteredServices.value[0] ?? null;
      if (initial) fetchRedUse(initial);
    }
    return;
  }
  if (tab === "correlation") {
    if (!selectedCorrelationService.value) {
      const initial = selectedService.value ?? filteredServices.value[0] ?? null;
      if (initial) fetchCorrelations(initial);
    }
    return;
  }
  if (tab === "network") {
    if (!selectedNetworkService.value) {
      const initial = selectedService.value ?? filteredServices.value[0] ?? null;
      if (initial) fetchNetwork(initial);
    }
    return;
  }
  if (tab === "backends") {
    if (!selectedBackendService.value) {
      const initial = selectedService.value ?? filteredServices.value[0] ?? null;
      if (initial) fetchBackends(initial);
    }
  }
});

function onSelectResourceService(service: ServiceNode | null) {
  fetchResources(service);
}

function onSelectRedUseService(service: ServiceNode | null) {
  fetchRedUse(service);
}

function onSelectCorrelationService(service: ServiceNode | null) {
  fetchCorrelations(service);
}

function onSelectNetworkService(service: ServiceNode | null) {
  fetchNetwork(service);
}

function onSelectBackendService(service: ServiceNode | null) {
  fetchBackends(service);
}
</script>

<template>
  <div class="k8s-page">
    <TfoPageHeader
      :title="t('monitoring.serviceIntelligence.title')"
      icon="carbon:intent-request-active"
      :subtitle="t('monitoring.serviceIntelligence.subtitle')"
    >
      <template #actions>
        <TfoSegmentedControl
          v-model="activeTab"
          :options="tabOptions"
        />
      </template>
    </TfoPageHeader>

    <template v-if="activeTab === 'discover'">
      <SinStatPanels
        :stats="stats"
        :services-with-traces="servicesWithTraces"
        :avg-p99="avgP99Latency"
      />
      <SinServiceFilters
        v-model:search="searchQuery"
        v-model:status="filterStatus"
        v-model:type="filterType"
        v-model:namespace="filterNamespace"
        v-model:environment="filterEnvironment"
        :status-options="statusOptions"
        :type-options="typeOptions"
        :namespace-options="namespaceOptions"
        :environment-options="environmentOptions"
        :matched-count="filteredServices.length"
        :total-count="services.length"
        :loading="loading"
        @refresh="fetchServices"
      />
      <SinDiscoverCharts
        :services="filteredServices"
        :stats="stats"
        :loading="loading"
      />
      <SinServiceListSection
        :services="filteredServices"
        :loading="loading"
        :is-infra="isInfra"
        :dependency-count="dependencyCount"
        @row-click="openDetail"
        @open-slo="openSlo"
      />
    </template>

    <SinResourcesSection
      v-else-if="activeTab === 'resources'"
      :services="filteredServices"
      :selected-service="selectedResourceService"
      :resources="resources"
      :trends="resourceTrends"
      :stat="resourceStat"
      :loading="resourcesLoading"
      @select-service="onSelectResourceService"
    />

    <SinRedUseSection
      v-else-if="activeTab === 'redUse'"
      :services="filteredServices"
      :selected-service="selectedRedUseService"
      :red="redSummary"
      :time-series="redTimeSeries"
      :top-endpoints="topEndpoints"
      :loading="redUseLoading"
      @select-service="onSelectRedUseService"
    />

    <SinCorrelationSection
      v-else-if="activeTab === 'correlation'"
      :services="filteredServices"
      :selected-service="selectedCorrelationService"
      :graph="correlationGraph"
      :logs="correlationLogs"
      :stat="correlationStat"
      :loading="correlationLoading"
      @select-service="onSelectCorrelationService"
    />

    <SinNetworkSection
      v-else-if="activeTab === 'network'"
      :services="filteredServices"
      :selected-service="selectedNetworkService"
      :graph="networkGraph"
      :flows="networkFlows"
      :stat="networkStat"
      :loading="networkLoading"
      @select-service="onSelectNetworkService"
    />

    <SinBackendsSection
      v-else-if="activeTab === 'backends'"
      :services="filteredServices"
      :selected-service="selectedBackendService"
      :backends="backends"
      :stat="backendStat"
      :loading="backendsLoading"
      @select-service="onSelectBackendService"
    />

    <TfoSectionCard
      v-else
      :title="t('monitoring.serviceIntelligence.comingSoon.title')"
      icon="carbon:tools"
    >
      <TfoEmptyState
        icon="carbon:tools"
        :title="t('monitoring.serviceIntelligence.comingSoon.title')"
        :description="t('monitoring.serviceIntelligence.comingSoon.description')"
      />
    </TfoSectionCard>

    <SinServiceDetailPanel
      :show="showDetailPanel"
      :service="selectedService"
      @update:show="showDetailPanel = $event"
    />

    <SinSloSlaDetailPanel
      :show="showSloPanel"
      :service="sloService"
      :sli="sloSli"
      :loading="sloLoading"
      @update:show="showSloPanel = $event"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/service-intelligence/index.scss"></style>
