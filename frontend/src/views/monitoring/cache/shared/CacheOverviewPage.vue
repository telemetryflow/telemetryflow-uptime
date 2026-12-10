<script setup lang="ts">
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { ref } from "vue";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import TfoHealthDonut from "@/platform/components/charts/TfoHealthDonut.vue";
import TfoTopListCard from "@/platform/components/data/TfoTopListCard.vue";
import TfoSeverityBanner from "@/platform/components/feedback/TfoSeverityBanner.vue";
import { CACHE_ENGINES, type CacheEngineKey } from "./cacheEngine";
import { useCacheOverview } from "./useCacheOverview";
import { CacheKpiRow, CacheInstanceTable, CacheOverviewFilters, CacheInstanceDetailPanel } from "./components";
import { useI18n } from "vue-i18n";

const { t } = useI18n();
const metricsCollapsed = ref(false);
const perfCollapsed = ref(false);
const effCollapsed = ref(false);

const props = defineProps<{ engineKey: CacheEngineKey }>();
const engine = CACHE_ENGINES[props.engineKey];

const {
  loading,
  instances,
  kpis,
  hitMissSegments,
  topByMemory,
  topByThroughput,
  search,
  statusFilter,
  filtered,
  statusOptions,
  throughputOption,
  memoryOption,
  alertBanner,
  reload,
} = useCacheOverview(engine);

const selectedInstanceId = ref<string | null>(null);
function openInstance(id?: string): void {
  if (id) selectedInstanceId.value = id;
}
function closeInstance(): void {
  selectedInstanceId.value = null;
}

// Deep-link support: the old per-instance detail PAGE route now redirects here
// with ?instance=<id>; open the right panel for it so bookmarked URLs still
// land on the instance detail.
const route = useRoute();
onMounted(() => {
  const inst = route.query.instance;
  if (typeof inst === "string" && inst) openInstance(inst);
});
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('monitoring.cache.overview.pageTitle', { engine: engine.label })"
      :icon="engine.icon"
      :subtitle="t('monitoring.cache.overview.pageSubtitle', { engine: engine.label })"
    >
      <template #actions>
        <TfoButton size="sm" variant="ghost" @click="reload">
          <TfoIcon icon="carbon:restart" />
          {{ t('common.refresh') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <CacheKpiRow :items="kpis" />

    <CacheOverviewFilters
      v-model:search="search"
      v-model:status-filter="statusFilter"
      :status-options="statusOptions"
      :filtered-count="filtered.length"
      :total-count="instances.length"
      @apply="reload"
      @refresh="reload"
    />

    <TfoSeverityBanner
      v-if="alertBanner"
      :severity="alertBanner.severity"
      :title="alertBanner.title"
      :description="alertBanner.description"
      :count="alertBanner.count"
    />

    <TfoSectionCard
      :title="t('monitoring.cache.overview.performanceSection')"
      icon="carbon:meter"
      v-model:collapsed="perfCollapsed"
    >
      <div class="grid grid--2">
        <TfoHealthDonut :title="t('monitoring.cache.overview.hitMissRatio')" icon="carbon:meter" :segments="hitMissSegments" :loading="loading" :total-label="t('monitoring.cache.overview.hitPercent')" />
        <TfoTopListCard :title="t('monitoring.cache.overview.topByMemory')" icon="carbon:memory" :items="topByMemory" :loading="loading" @item-click="(_i, idx) => openInstance(instances[idx]?.id)" />
      </div>
    </TfoSectionCard>

    <TfoSectionCard
      :title="t('monitoring.cache.overview.metricsSection')"
      icon="carbon:chart-line"
      v-model:collapsed="metricsCollapsed"
    >
      <div class="grid grid--2">
        <TfoChartPanel widget-id="CAH10001" signal="metrics" :title="t('monitoring.cache.metrics.throughput')" :subtitle="t('monitoring.cache.overview.throughputSubtitle')" icon="carbon:flash" unit="ops/s" :description="t('monitoring.cache.overview.throughputDesc')" :option="throughputOption" :loading="loading" show-query-bar :query-collapsed="true" />
        <TfoChartPanel widget-id="CAH10002" signal="metrics" :title="t('monitoring.cache.metrics.memoryUsage')" :subtitle="t('monitoring.cache.overview.memoryUsageSubtitle')" icon="carbon:memory" unit="B" :description="t('monitoring.cache.overview.memoryDesc')" :option="memoryOption" :loading="loading" show-query-bar :query-collapsed="true" />
      </div>
    </TfoSectionCard>

    <TfoSectionCard
      :title="t('monitoring.cache.overview.efficiencySection')"
      icon="carbon:chart-ring"
      v-model:collapsed="effCollapsed"
    >
      <div class="grid grid--2">
        <TfoTopListCard :title="t('monitoring.cache.overview.topByThroughput')" icon="carbon:flash" :items="topByThroughput" :loading="loading" @item-click="(_i, idx) => openInstance(instances[idx]?.id)" />
        <TfoHealthDonut :title="t('monitoring.cache.overview.cacheEfficiency')" icon="carbon:chart-ring" :segments="hitMissSegments" :loading="loading" :total-label="t('monitoring.cache.overview.hitPercent')" />
      </div>
    </TfoSectionCard>

    <CacheInstanceTable :instances="filtered" :loading="loading" @row-click="openInstance" />

    <CacheInstanceDetailPanel
      :engine-key="engine.key"
      :instance-id="selectedInstanceId"
      @close="closeInstance"
    />
  </div>
</template>
