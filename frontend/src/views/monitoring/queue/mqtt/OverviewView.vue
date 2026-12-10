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
import { useMqttOverview } from "./useMqttOverview";
import { barFromTopList, rowMatchesQuery } from "../shared/queueOverviewHelpers";
import {
  MqttStatPanels,
  MqttCharts,
  MqttTopLists,
  MqttTables,
  MqttInstanceDetailPanel,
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
  topics,
  throughputOption,
  topTopics,
  topRetained,
  topicColumns,
  loadAll,
} = useMqttOverview({ onView: (id: string) => (selectedId.value = id) });
const metricsCollapsed = ref(false);

const search = ref("");
const qosFilter = ref<number[]>([]);
const qosOptions = computed(() =>
  Array.from(new Set(topics.value.map((tp) => tp.qos)))
    .sort((a, b) => a - b)
    .map((q) => ({ label: String(q), value: q })),
);
const filteredTopics = computed(() =>
  topics.value.filter(
    (r) =>
      (qosFilter.value.length ? qosFilter.value.includes(r.qos) : true) &&
      rowMatchesQuery(r, search.value),
  ),
);
const barOption = computed(() => barFromTopList(topTopics.value));
const noConnections = computed(() => (summary.value ? summary.value.connections === 0 : false));
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('monitoring.queue.mqtt.title')"
      icon="simple-icons:eclipsemosquitto"
      :subtitle="t('monitoring.queue.mqtt.subtitle')"
    />

    <MqttStatPanels :summary="summary" />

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
          <label class="filter-label"><TfoIcon icon="carbon:network-3" /> {{ t('monitoring.queue.shared.qosFilterLabel') }}</label>
          <TfoSelect v-model:value="qosFilter" :options="qosOptions" multiple clearable size="small" :placeholder="t('monitoring.queue.shared.filterAll')" />
        </div>
      </div>
    </TfoFilterSection>

    <TfoSeverityBanner
      v-if="noConnections"
      severity="warning"
      :title="t('monitoring.queue.shared.attentionTitle')"
      :description="t('monitoring.queue.shared.attentionDesc')"
    />

    <TfoSectionCard
      v-model:collapsed="metricsCollapsed"
      :title="t('monitoring.queue.shared.metrics')"
      icon="carbon:chart-line"
    >
      <MqttCharts
        :throughput-option="throughputOption"
        :bar-option="barOption"
        :loading="loading"
      />
      <MqttTopLists
        :top-topics="topTopics"
        :top-retained="topRetained"
        :loading="loading"
      />
    </TfoSectionCard>

    <MqttTables
      :topics="filteredTopics"
      :topic-columns="topicColumns"
      :loading="loading"
    />

    <MqttInstanceDetailPanel
      :instance-id="selectedId"
      @close="selectedId = null"
    />
  </div>
</template>
