<script setup lang="ts">
// Host Map — Datadog-style honeycomb view of the VM/host inventory, colored by a
// selected resource metric, with a hover resource tooltip and a backing datatable.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  TfoPageHeader,
  TfoCard,
  TfoStatCard,
  TfoHexViewPanel,
  TfoSegmentedControl,
  type TfoSegmentOption,
} from "@/platform";
import { useHostMapData, type HostMapMetric } from "./host-map/useHostMapData";
import InfraVmFilterSection from "@/views/monitoring/infra/infra-components/InfraVmFilterSection.vue";
import { InfraVMDetailsPanel } from "@/views/monitoring/infra/infra-components";
import { useInfraStore } from "@/store";
import HostListSection from "./host-map/components/HostListSection.vue";
import RegionGroupSection from "./host-map/components/RegionGroupSection.vue";

const { t } = useI18n();

const infraStore = useInfraStore();

function applyFilters() {
  // Filters are store-backed live computeds — Apply just refreshes the
  // inventory underneath (same contract as the other infra pages).
  void infraStore.fetchVirtualMachines();
}

function handleRefresh() {
  void infraStore.fetchVirtualMachines();
}

const {
  loading,
  metric,
  metricLabel,
  hexHosts,
  hosts,
  totalHosts,
  healthyHosts,
  criticalHosts,
  degradedHosts,
  regionGroups,
  selectedRegion,
  toggleRegion,
  clearRegion,
  formatBytes,
  selectHost,
  showDetailPanel,
  detailVM,
} = useHostMapData();

const METRIC_OPTIONS = computed<TfoSegmentOption[]>(() => [
  { value: "cpu", label: t("monitoring.infra.metric.cpu"), icon: "carbon:chip" },
  { value: "memory", label: t("monitoring.infra.metric.memory"), icon: "carbon:chart-histogram" },
  { value: "disk", label: t("monitoring.infra.metric.disk"), icon: "carbon:data-base" },
]);
</script>

<template>
  <div class="page-host-map grid">
    <TfoPageHeader
      :title="t('monitoring.infra.hostMap.title')"
      :subtitle="t('monitoring.infra.hostMap.subtitle')"
      icon="carbon:hexagon-outline"
    />

    <div class="grid grid--4">
      <TfoStatCard
        :label="t('monitoring.infra.hostMap.totalHosts')"
        :value="totalHosts"
        icon="carbon:bare-metal-server"
        accent="info"
      />
      <TfoStatCard
        :label="t('monitoring.infra.hostMap.healthy')"
        :value="healthyHosts"
        icon="carbon:checkmark-outline"
        accent="success"
      />
      <TfoStatCard
        :label="t('monitoring.infra.hostMap.degraded')"
        :value="degradedHosts"
        icon="carbon:warning"
        accent="warning"
      />
      <TfoStatCard
        :label="t('monitoring.infra.hostMap.critical', { metric: metricLabel })"
        :value="criticalHosts"
        icon="carbon:warning-alt"
        accent="error"
      />
    </div>

    <!-- Filter Section — shared VM filter (store-backed provider/region/
         status/instance-type/role/VM selects), same as the other infra pages -->
    <InfraVmFilterSection
      :filtered-count="infraStore.filteredVMs.length"
      :total-count="infraStore.virtualMachines.length"
      @apply="applyFilters"
      @refresh="handleRefresh"
    />

    <RegionGroupSection
      :groups="regionGroups"
      :selected="selectedRegion"
      @select="toggleRegion"
      @clear="clearRegion"
    />

    <TfoCard
      :title="t('monitoring.infra.hostMap.title')"
      icon="carbon:hexagon-outline"
      :subtitle="t('monitoring.infra.hostMap.cardSubtitle')"
    >
      <template #actions>
        <TfoSegmentedControl
          v-model="metric"
          :options="METRIC_OPTIONS"
          size="small"
        />
      </template>

      <TfoHexViewPanel
        :hosts="hexHosts"
        :metric-label="metricLabel"
        :loading="loading"
        :radius="58"
        grid-mode
        @host-click="selectHost"
      />
    </TfoCard>

    <HostListSection
      :hosts="hosts"
      :loading="loading"
      :format-bytes="formatBytes"
      @row-click="selectHost"
    />

    <!-- Right-panel VM details — opened by a honeycomb hex OR a host-list row click -->
    <InfraVMDetailsPanel v-model:show="showDetailPanel" :vm="detailVM" />
  </div>
</template>
