<script setup lang="ts">
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  TfoPageHeader,
  TfoSpinner,
  TfoSectionCard,
  TfoSeverityBanner,
  TfoFilterSection,
  TfoTextInput,
  TfoSelect,
  TfoBadge,
  TfoButton,
  TfoIcon,
} from "@/platform";
import { useConfluentOverview } from "./useConfluentOverview";
import { barFromTopList, rowMatchesQuery } from "../shared/queueOverviewHelpers";

const { t } = useI18n();
import {
  ConfluentStatPanels,
  ConfluentCharts,
  ConfluentTopLists,
  ConfluentTables,
  ConfluentInstanceDetailPanel,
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
  statValueMap,
  throughputOption,
  topTopics,
  topConsumerGroups,
  topics,
  consumerGroups,
  load,
  goDetail,
} = useConfluentOverview({ onView: (id: string) => (selectedId.value = id) });
const metricsCollapsed = ref(false);

function openPanel() {
  goDetail("confluent-prod");
}

const search = ref("");
const stateFilter = ref<string[]>([]);
const groupStateOptions = computed(() =>
  Array.from(new Set(consumerGroups.value.map((g) => g.state))).map((s) => ({ label: s, value: s })),
);
const filteredTopics = computed(() => topics.value.filter((r) => rowMatchesQuery(r, search.value)));
const filteredGroups = computed(() =>
  consumerGroups.value.filter(
    (r) =>
      (stateFilter.value.length ? stateFilter.value.includes(r.state) : true) &&
      rowMatchesQuery(r, search.value),
  ),
);
const barOption = computed(() => barFromTopList(topTopics.value));
const underReplicated = computed(() => summary.value?.underReplicatedPartitions ?? 0);
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('monitoring.queue.confluent.title')"
      :subtitle="t('monitoring.queue.confluent.subtitle')"
      icon="carbon:message-queue"
    />
    <TfoSpinner v-if="loading" />
    <template v-else>
      <ConfluentStatPanels :values="statValueMap" />

      <TfoFilterSection :title="t('monitoring.queue.shared.filtersTitle')" icon="filter">
        <template #actions>
          <TfoBadge :variant="filteredTopics.length > 0 ? 'success' : 'error'">
            <span class="badge-number">{{ filteredTopics.length }}</span>
            / {{ topics.length }}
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
        <ConfluentCharts
          :throughput-option="throughputOption"
          :bar-option="barOption"
          :loading="loading"
        />
        <ConfluentTopLists
          :top-topics="topTopics"
          :top-consumer-groups="topConsumerGroups"
          :loading="loading"
        />
      </TfoSectionCard>

      <ConfluentTables
        :topics="filteredTopics"
        :consumer-groups="filteredGroups"
        :loading="loading"
        @view="openPanel"
      />
    </template>
    <ConfluentInstanceDetailPanel
      :instance-id="selectedId"
      @close="selectedId = null"
    />
  </div>
</template>
