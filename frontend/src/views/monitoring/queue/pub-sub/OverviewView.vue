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
import { usePubSubOverview } from "./usePubSubOverview";
import { barFromTopList, rowMatchesQuery } from "../shared/queueOverviewHelpers";
import {
  PubSubStatPanels,
  PubSubCharts,
  PubSubTopLists,
  PubSubTables,
  PubSubInstanceDetailPanel,
} from "./components";

const { t } = useI18n();

const selectedId = ref<string | null>(null);

// Deep-link: the old detail PAGE route redirects here with ?instance=<id> ->
// open the right panel so bookmarked instance URLs still resolve.
const route = useRoute();
onMounted(() => {
  const inst = route.query.instance;
  if (typeof inst === "string" && inst) selectedId.value = inst;
});

const {
  loading,
  summary,
  subscriptions,
  throughputOption,
  topSubsByUnacked,
  topByAckRate,
  subscriptionColumns,
  loadAll,
} = usePubSubOverview({ onView: (id: string) => (selectedId.value = id) });
const metricsCollapsed = ref(false);

const search = ref("");
const statusFilter = ref<string[]>([]);
const statusOptions = computed(() =>
  Array.from(new Set(subscriptions.value.map((s) => s.status))).map((s) => ({ label: s, value: s })),
);
const filteredSubscriptions = computed(() =>
  subscriptions.value.filter(
    (r) =>
      (statusFilter.value.length ? statusFilter.value.includes(r.status) : true) &&
      rowMatchesQuery(r, search.value),
  ),
);
const barOption = computed(() => barFromTopList(topSubsByUnacked.value, { color: "#f59e0b" }));
const deadLetters = computed(() => summary.value?.deadLetterTopics ?? 0);
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('monitoring.queue.pubsub.title')"
      icon="carbon:cloud"
      :subtitle="t('monitoring.queue.pubsub.subtitle')"
    />

    <PubSubStatPanels :summary="summary" />

    <TfoFilterSection :title="t('monitoring.queue.shared.filtersTitle')" icon="filter">
      <template #actions>
        <TfoBadge :variant="filteredSubscriptions.length > 0 ? 'success' : 'error'">
          <span class="badge-number">{{ filteredSubscriptions.length }}</span>
          / {{ subscriptions.length }}
        </TfoBadge>
        <div class="filter-buttons">
          <TfoButton variant="primary" size="sm" @click="loadAll">
            <template #icon-left><TfoIcon icon="carbon:checkmark" :size="14" /></template>
            {{ t('common.apply') }}
          </TfoButton>
          <TfoButton variant="secondary" size="sm" @click="loadAll">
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
          <label class="filter-label"><TfoIcon icon="carbon:flag" /> {{ t('monitoring.queue.shared.statusFilterLabel') }}</label>
          <TfoSelect v-model:value="statusFilter" :options="statusOptions" multiple clearable size="small" :placeholder="t('monitoring.queue.shared.filterAll')" />
        </div>
      </div>
    </TfoFilterSection>

    <TfoSeverityBanner
      v-if="deadLetters > 0"
      severity="warning"
      :count="deadLetters"
      :title="t('monitoring.queue.shared.attentionTitle')"
      :description="t('monitoring.queue.shared.attentionDesc')"
    />

    <TfoSectionCard
      v-model:collapsed="metricsCollapsed"
      :title="t('monitoring.queue.shared.metrics')"
      icon="carbon:chart-line"
    >
      <PubSubCharts
        :throughput-option="throughputOption"
        :bar-option="barOption"
        :loading="loading"
      />
      <PubSubTopLists
        :top-subs-by-unacked="topSubsByUnacked"
        :top-by-ack-rate="topByAckRate"
        :loading="loading"
      />
    </TfoSectionCard>

    <PubSubTables
      :subscriptions="filteredSubscriptions"
      :subscription-columns="subscriptionColumns"
      :loading="loading"
    />

    <PubSubInstanceDetailPanel
      :instance-id="selectedId"
      @close="selectedId = null"
    />
  </div>
</template>
