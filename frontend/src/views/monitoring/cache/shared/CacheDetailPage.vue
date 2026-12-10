<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoBadge from "@/platform/components/badges/TfoBadge.vue";
import { ref } from "vue";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import TfoKeyValueGrid from "@/platform/components/data/TfoKeyValueGrid.vue";
import { TfoHistoryTimelineEvents } from "@/platform";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import TfoSpinner from "@/platform/components/loader/TfoSpinner.vue";
import { CACHE_ENGINES, type CacheEngineKey } from "./cacheEngine";
import { useCacheDetail } from "./useCacheDetail";
import { CacheKpiRow, CacheKeyspaceTable, CacheSlowlogTable } from "./components";
import { useI18n } from "vue-i18n";

const { t } = useI18n();
const metricsCollapsed = ref(false);

const props = defineProps<{ engineKey: CacheEngineKey }>();
const engine = CACHE_ENGINES[props.engineKey];

const {
  instanceId,
  loading,
  instance,
  kpis,
  metadata,
  commandOption,
  throughputOption,
  memoryOption,
  hitRateOption,
  evictionsOption,
  keyspaceRows,
  slowlog,
  events,
  statusVar,
  goBack,
} = useCacheDetail(engine);
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="instance?.displayName ?? instanceId"
      :subtitle="t('monitoring.cache.detail.pageSubtitle', { engine: engine.label })"
      :icon="engine.icon"
    >
      <template #actions>
        <TfoButton size="sm" variant="ghost" @click="goBack">
          <TfoIcon icon="carbon:arrow-left" />
          {{ t('common.back') }}
        </TfoButton>
        <TfoBadge v-if="instance" :variant="statusVar">{{ instance.status }}</TfoBadge>
        <TfoBadge v-if="instance?.mode" variant="default">{{ instance.mode }}</TfoBadge>
      </template>
    </TfoPageHeader>

    <TfoSpinner v-if="loading && !instance" />
    <template v-else>
      <CacheKpiRow :items="kpis" />

      <TfoSectionCard :title="t('monitoring.cache.detail.metadataTitle')" icon="carbon:information">
        <TfoKeyValueGrid :items="metadata" :columns="3" />
      </TfoSectionCard>

      <TfoSectionCard
        :title="t('monitoring.cache.overview.metricsSection')"
        icon="carbon:chart-line"
        v-model:collapsed="metricsCollapsed"
      >
        <div class="grid grid--2">
          <TfoChartPanel widget-id="CAH10010" signal="metrics" :title="t('monitoring.cache.metrics.throughput')" :subtitle="t('monitoring.cache.detail.throughputSubtitle')" icon="carbon:flash" unit="ops/s" :description="t('monitoring.cache.detail.throughputDesc')" :option="throughputOption" :height="CHART_HEIGHT_MINI" :loading="loading" show-query-bar :query-collapsed="true" />
          <TfoChartPanel widget-id="CAH10011" signal="metrics" :title="t('monitoring.cache.metrics.memoryUsage')" :subtitle="t('monitoring.cache.detail.memoryUsageSubtitle')" icon="carbon:memory" unit="B" :description="t('monitoring.cache.detail.memoryDesc')" :option="memoryOption" :height="CHART_HEIGHT_MINI" :loading="loading" show-query-bar :query-collapsed="true" />
        </div>

        <div class="grid grid--2">
          <TfoChartPanel widget-id="CAH10012" signal="metrics" :title="t('monitoring.cache.metrics.hitRate')" :subtitle="t('monitoring.cache.detail.hitRateSubtitle')" icon="carbon:target" unit="%" :description="t('monitoring.cache.detail.hitRateDesc')" :option="hitRateOption" :height="CHART_HEIGHT_MINI" :loading="loading" show-query-bar :query-collapsed="true" />
          <TfoChartPanel widget-id="CAH10013" signal="metrics" :title="t('monitoring.cache.detail.commandStats')" :subtitle="t('monitoring.cache.detail.commandSubtitle')" icon="carbon:terminal" unit="ops/s" :description="t('monitoring.cache.detail.commandDesc')" :option="commandOption" :height="CHART_HEIGHT_MINI" :loading="loading" show-query-bar :query-collapsed="true" />
        </div>

        <TfoChartPanel widget-id="CAH10014" signal="metrics" :title="t('monitoring.cache.metrics.evictions')" :subtitle="t('monitoring.cache.detail.evictionsSubtitle')" icon="carbon:trash-can" unit="keys" :description="t('monitoring.cache.detail.evictionsDesc')" :option="evictionsOption" :height="CHART_HEIGHT_MINI" :loading="loading" show-query-bar :query-collapsed="true" />
      </TfoSectionCard>

      <CacheKeyspaceTable :rows="keyspaceRows" :loading="loading" />

      <CacheSlowlogTable v-if="engine.key === 'redis'" :entries="slowlog" :loading="loading" />

      <div class="grid grid--2">
        <TfoSectionCard :title="t('monitoring.cache.detail.eventsTitle')" icon="carbon:event-schedule">
          <TfoHistoryTimelineEvents :events="events" />
        </TfoSectionCard>
        <TfoRawJsonSection
          :data="(instance ?? {}) as unknown as Record<string, unknown>"
          :label="t('monitoring.cache.detail.rawTitle')"
          :title="t('common.viewRawJson')"
          icon="code"
          :default-open="false"
          class="tfo-rawjson-section detail-section"
        />
      </div>
    </template>
  </div>
</template>
