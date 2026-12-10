<script setup lang="ts">
// HostMapSection — surfaces the Datadog-style honeycomb Host Map (plus the
// per-region density grid) on the Infra Overview page. Reuses the exact same
// data layer + components as the dedicated Host Map page, driven by the shared
// infra store so it respects the page's filters with no extra data fetching.
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  TfoSectionCard,
  TfoHexViewPanel,
  TfoSegmentedControl,
  type TfoSegmentOption,
} from "@/platform";
import { useHostMapData } from "../host-map/useHostMapData";
import RegionGroupSection from "../host-map/components/RegionGroupSection.vue";
import { InfraVMDetailsPanel } from "../infra-components";

const { t } = useI18n();

const {
  loading,
  metric,
  metricLabel,
  hexHosts,
  totalHosts,
  regionGroups,
  selectedRegion,
  toggleRegion,
  clearRegion,
  selectHost,
  showDetailPanel,
  detailVM,
} = useHostMapData();

const collapsed = ref(false);

const METRIC_OPTIONS = computed<TfoSegmentOption[]>(() => [
  { value: "cpu", label: t("monitoring.infra.metric.cpu"), icon: "carbon:chip" },
  { value: "memory", label: t("monitoring.infra.metric.memory"), icon: "carbon:chart-histogram" },
  { value: "disk", label: t("monitoring.infra.metric.disk"), icon: "carbon:data-base" },
]);
</script>

<template>
  <!-- Per-region density grid (clicking a box filters the hex map + page) -->
  <RegionGroupSection
    :groups="regionGroups"
    :selected="selectedRegion"
    @select="toggleRegion"
    @clear="clearRegion"
  />

  <!-- Honeycomb Host Map -->
  <TfoSectionCard
    :title="t('monitoring.infra.hostMap.title')"
    icon="carbon:hexagon-outline"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span class="section-badge badge-info">
        <span class="badge-number">{{ totalHosts }}</span>
        {{ t('monitoring.infra.hostMap.totalHosts') }}
      </span>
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
  </TfoSectionCard>

  <!-- Right-panel VM details — opened by a honeycomb hex click -->
  <InfraVMDetailsPanel v-model:show="showDetailPanel" :vm="detailVM" />
</template>
