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
import { useRabbitmqOverview } from "./useRabbitmqOverview";
import { barFromTopList, rowMatchesQuery } from "../shared/queueOverviewHelpers";

const { t } = useI18n();
import {
  RabbitmqStatPanels,
  RabbitmqCharts,
  RabbitmqTopLists,
  RabbitmqTables,
  RabbitmqInstanceDetailPanel,
} from "./components";

const {
  loading,
  summary,
  queues,
  exchanges,
  throughputOption,
  topQueues,
  load,
} = useRabbitmqOverview();

const RABBITMQ_ID = "rabbitmq-prod";
const UNACKED_WARN = 5000;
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
const stateFilter = ref<string[]>([]);
const queueStateOptions = computed(() =>
  Array.from(new Set(queues.value.map((q) => q.state))).map((s) => ({ label: s, value: s })),
);
const filteredQueues = computed(() =>
  queues.value.filter(
    (r) =>
      (stateFilter.value.length ? stateFilter.value.includes(r.state) : true) &&
      rowMatchesQuery(r, search.value),
  ),
);
const filteredExchanges = computed(() => exchanges.value.filter((r) => rowMatchesQuery(r, search.value)));
const barOption = computed(() => barFromTopList(topQueues.value, { color: "#f59e0b" }));
const unacked = computed(() => summary.value?.messagesUnacked ?? 0);
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('monitoring.queue.rabbitmq.title')"
      :subtitle="t('monitoring.queue.rabbitmq.subtitle')"
      icon="simple-icons:rabbitmq"
    />

    <RabbitmqStatPanels :summary="summary" />

    <TfoFilterSection :title="t('monitoring.queue.shared.filtersTitle')" icon="filter">
      <template #actions>
        <TfoBadge :variant="filteredQueues.length > 0 ? 'success' : 'error'">
          <span class="badge-number">{{ filteredQueues.length }}</span>
          / {{ queues.length }}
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
          <label class="filter-label"><TfoIcon icon="carbon:flow" /> {{ t('monitoring.queue.shared.stateFilterLabel') }}</label>
          <TfoSelect v-model:value="stateFilter" :options="queueStateOptions" multiple clearable size="small" :placeholder="t('monitoring.queue.shared.filterAll')" />
        </div>
      </div>
    </TfoFilterSection>

    <TfoSeverityBanner
      v-if="unacked > UNACKED_WARN"
      severity="warning"
      :count="unacked"
      :title="t('monitoring.queue.shared.attentionTitle')"
      :description="t('monitoring.queue.shared.attentionDesc')"
    />

    <TfoSectionCard
      v-model:collapsed="metricsCollapsed"
      :title="t('monitoring.queue.shared.metrics')"
      icon="carbon:chart-line"
    >
      <RabbitmqCharts
        :throughput-option="throughputOption"
        :bar-option="barOption"
        :loading="loading"
      />
      <RabbitmqTopLists
        :items="topQueues"
        :loading="loading"
      />
    </TfoSectionCard>

    <RabbitmqTables
      :queues="filteredQueues"
      :exchanges="filteredExchanges"
      :loading="loading"
      @view-queue="selectedId = RABBITMQ_ID"
    />

    <RabbitmqInstanceDetailPanel
      :instance-id="selectedId"
      @close="selectedId = null"
    />
  </div>
</template>
