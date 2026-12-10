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
import { useKafkaOverview } from "./useKafkaOverview";
import { barFromTopList, rowMatchesQuery } from "../shared/queueOverviewHelpers";

const { t } = useI18n();
import {
  KafkaStatPanels,
  KafkaCharts,
  KafkaTopLists,
  KafkaTables,
  KafkaInstanceDetailPanel,
} from "./components";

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
  topics,
  groups,
  throughputOption,
  topTopics,
  topGroupsByLag,
  groupColumns,
  topicColumns,
  loadAll,
} = useKafkaOverview({ onView: (id: string) => (selectedId.value = id) });

const metricsCollapsed = ref(false);

// ── Filter (client-side search over topics + consumer groups) ──────────────
const search = ref("");
const stateFilter = ref<string[]>([]);
const groupStateOptions = computed(() =>
  Array.from(new Set(groups.value.map((g) => g.state))).map((s) => ({ label: s, value: s })),
);
const filteredTopics = computed(() => topics.value.filter((r) => rowMatchesQuery(r, search.value)));
const filteredGroups = computed(() =>
  groups.value.filter(
    (r) =>
      (stateFilter.value.length ? stateFilter.value.includes(r.state) : true) &&
      rowMatchesQuery(r, search.value),
  ),
);

// ── 2nd graph (mandatory): busiest topics by throughput, from real data ────
const barOption = computed(() => barFromTopList(topTopics.value));

// ── Severity banner trigger: under-replicated partitions = data-loss risk ──
const underReplicated = computed(() => summary.value?.underReplicatedPartitions ?? 0);
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('monitoring.queue.kafka.title')"
      icon="simple-icons:apachekafka"
      :subtitle="t('monitoring.queue.kafka.subtitle')"
    />

    <KafkaStatPanels :summary="summary" />

    <TfoFilterSection :title="t('monitoring.queue.shared.filtersTitle')" icon="filter">
      <template #actions>
        <TfoBadge :variant="filteredTopics.length > 0 ? 'success' : 'error'">
          <span class="badge-number">{{ filteredTopics.length }}</span>
          / {{ topics.length }}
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
          <label class="filter-label"><TfoIcon icon="carbon:group" /> {{ t('monitoring.queue.shared.stateFilterLabel') }}</label>
          <TfoSelect v-model:value="stateFilter" :options="groupStateOptions" multiple clearable size="small" :placeholder="t('monitoring.queue.shared.filterAll')" />
        </div>
      </div>
    </TfoFilterSection>

    <TfoSeverityBanner
      v-if="underReplicated > 0"
      severity="critical"
      :count="underReplicated"
      :title="t('monitoring.queue.shared.attentionTitle')"
      :description="t('monitoring.queue.shared.attentionDesc')"
    />

    <TfoSectionCard
      v-model:collapsed="metricsCollapsed"
      :title="t('monitoring.queue.shared.metrics')"
      icon="carbon:chart-line"
    >
      <KafkaCharts
        :throughput-option="throughputOption"
        :bar-option="barOption"
        :loading="loading"
      />
      <KafkaTopLists
        :top-topics="topTopics"
        :top-groups-by-lag="topGroupsByLag"
        :loading="loading"
      />
    </TfoSectionCard>

    <KafkaTables
      :groups="filteredGroups"
      :topics="filteredTopics"
      :group-columns="groupColumns"
      :topic-columns="topicColumns"
      :loading="loading"
    />

    <KafkaInstanceDetailPanel
      :instance-id="selectedId"
      @close="selectedId = null"
    />
  </div>
</template>
