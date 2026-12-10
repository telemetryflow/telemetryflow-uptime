<script setup lang="ts">
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  TfoPageHeader,
  TfoSectionCard,
  TfoSeverityBanner,
  TfoFilterSection,
  TfoTextInput,
  TfoSelect,
  TfoBadge,
  TfoButton,
  TfoIcon,
} from "@/platform";
import { useJetstreamOverview } from "./useJetstreamOverview";
import { barFromTopList, rowMatchesQuery } from "../shared/queueOverviewHelpers";

const { t } = useI18n();
import {
  JetstreamStatPanels,
  JetstreamCharts,
  JetstreamTopLists,
  JetstreamTables,
  JetstreamInstances,
  JetstreamInstanceDetailPanel,
} from "./components";

const { loading, summary, streams, consumers, instances, throughputOption, topStreams, load } = useJetstreamOverview();
const metricsCollapsed = ref(false);
const selectedId = ref<string | null>(null);

// Deep-link: the old detail PAGE route redirects here with ?instance=<id> ->
// open the right panel so bookmarked instance URLs still resolve.
const route = useRoute();
onMounted(() => {
  const inst = route.query.instance;
  if (typeof inst === "string" && inst) selectedId.value = inst;
});

const search = ref("");
const storageFilter = ref<string[]>([]);
const storageOptions = computed(() =>
  Array.from(new Set(streams.value.map((s) => s.storage))).map((s) => ({ label: s, value: s })),
);
const filteredStreams = computed(() =>
  streams.value.filter(
    (r) =>
      (storageFilter.value.length ? storageFilter.value.includes(r.storage) : true) &&
      rowMatchesQuery(r, search.value),
  ),
);
const filteredConsumers = computed(() => consumers.value.filter((r) => rowMatchesQuery(r, search.value)));
const barOption = computed(() => barFromTopList(topStreams.value, { color: "#8b5cf6" }));
const slowConsumers = computed(() => summary.value?.slowConsumers ?? 0);
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('monitoring.queue.jetstream.title')"
      icon="carbon:message-queue"
      :subtitle="t('monitoring.queue.jetstream.subtitle')"
    />
    <JetstreamStatPanels :summary="summary" />

    <TfoFilterSection :title="t('monitoring.queue.shared.filtersTitle')" icon="filter">
      <template #actions>
        <TfoBadge :variant="filteredStreams.length > 0 ? 'success' : 'error'">
          <span class="badge-number">{{ filteredStreams.length }}</span>
          / {{ streams.length }}
        </TfoBadge>
        <div class="filter-buttons">
          <TfoButton variant="primary" size="sm" @click="load">
            <template #icon-left><TfoIcon icon="carbon:checkmark" :size="14" /></template>
            {{ t('common.apply') }}
          </TfoButton>
          <TfoButton variant="secondary" size="sm" @click="load">
            <template #icon-left><TfoIcon icon="carbon:renew" :size="14" /></template>
            {{ t('common.refresh') }}
          </TfoButton>
        </div>
      </template>
      <div class="filter-row">
        <div class="filter-item">
          <label class="filter-label"><TfoIcon icon="carbon:search" /> {{ t('common.search') }}</label>
          <TfoTextInput v-model:value="search" :placeholder="t('monitoring.queue.shared.searchPlaceholder')" clearable size="small" />
        </div>
        <div class="filter-item">
          <label class="filter-label"><TfoIcon icon="carbon:data-base" /> {{ t('monitoring.queue.shared.storageFilterLabel') }}</label>
          <TfoSelect v-model:value="storageFilter" :options="storageOptions" multiple clearable size="small" :placeholder="t('monitoring.queue.shared.filterAll')" />
        </div>
      </div>
    </TfoFilterSection>

    <TfoSeverityBanner
      v-if="slowConsumers > 0"
      severity="warning"
      :count="slowConsumers"
      :title="t('monitoring.queue.shared.attentionTitle')"
      :description="t('monitoring.queue.shared.attentionDesc')"
    />

    <TfoSectionCard
      :title="t('monitoring.queue.shared.metrics')"
      icon="carbon:chart-line"
      v-model:collapsed="metricsCollapsed"
    >
      <JetstreamCharts :throughput-option="throughputOption" :bar-option="barOption" :loading="loading" />
      <JetstreamTopLists :top-streams="topStreams" :loading="loading" />
    </TfoSectionCard>

    <JetstreamTables :streams="filteredStreams" :consumers="filteredConsumers" :loading="loading" />
    <JetstreamInstances
      :instances="instances"
      :loading="loading"
      @view="(id: string) => (selectedId = id)"
    />
    <JetstreamInstanceDetailPanel :instance-id="selectedId" @close="selectedId = null" />
  </div>
</template>
