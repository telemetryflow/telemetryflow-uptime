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
import { useNatsCoreOverview } from "./useNatsCoreOverview";
import { barFromTopList, rowMatchesQuery } from "../shared/queueOverviewHelpers";

const { t } = useI18n();
import {
  NatsCoreStatPanels,
  NatsCoreCharts,
  NatsCoreTopLists,
  NatsCoreTables,
  NatsCoreInstances,
  NatsCoreInstanceDetailPanel,
} from "./components";

const { loading, summary, subjects, instances, topSubjects, throughputOption, load } = useNatsCoreOverview();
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
// NATS Core subjects have no categorical column; derive an activity facet from
// whether a subject currently has subscribers (data-backed, client-side).
const activityFilter = ref<string[]>([]);
const activityOptions = computed(() => [
  { label: t("monitoring.queue.shared.activityActive"), value: "active" },
  { label: t("monitoring.queue.shared.activityIdle"), value: "idle" },
]);
const filteredSubjects = computed(() =>
  subjects.value.filter(
    (r) =>
      (activityFilter.value.length
        ? activityFilter.value.includes(r.subscribers > 0 ? "active" : "idle")
        : true) && rowMatchesQuery(r, search.value),
  ),
);
const barOption = computed(() => barFromTopList(topSubjects.value, { color: "#10b981" }));
const slowConsumers = computed(() => summary.value?.slowConsumers ?? 0);
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('monitoring.queue.natsCore.title')"
      icon="carbon:message-queue"
      :subtitle="t('monitoring.queue.natsCore.subtitle')"
    />
    <NatsCoreStatPanels :summary="summary" />

    <TfoFilterSection :title="t('monitoring.queue.shared.filtersTitle')" icon="filter">
      <template #actions>
        <TfoBadge :variant="filteredSubjects.length > 0 ? 'success' : 'error'">
          <span class="badge-number">{{ filteredSubjects.length }}</span>
          / {{ subjects.length }}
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
          <label class="filter-label"><TfoIcon icon="carbon:pulse" /> {{ t('monitoring.queue.shared.activityFilterLabel') }}</label>
          <TfoSelect v-model:value="activityFilter" :options="activityOptions" multiple clearable size="small" :placeholder="t('monitoring.queue.shared.filterAll')" />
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
      <NatsCoreCharts :option="throughputOption" :bar-option="barOption" :loading="loading" />
      <NatsCoreTopLists :items="topSubjects" :loading="loading" />
    </TfoSectionCard>

    <NatsCoreTables :subjects="filteredSubjects" :loading="loading" />
    <NatsCoreInstances
      :instances="instances"
      :loading="loading"
      @view="(id: string) => (selectedId = id)"
    />
    <NatsCoreInstanceDetailPanel :instance-id="selectedId" @close="selectedId = null" />
  </div>
</template>
