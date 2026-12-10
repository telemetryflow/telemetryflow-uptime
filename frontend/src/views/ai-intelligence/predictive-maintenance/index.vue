<script setup lang="ts">
import { computed, ref } from "vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoCard from "@/platform/components/cards/TfoCard.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { TfoPageHeader, TfoSectionCard, TfoFilterSection, TfoSelect } from "@/platform";
import { NButton, type SelectOption } from "naive-ui";
import { useI18n } from "vue-i18n";
import { usePredictiveMaintenanceData } from "./usePredictiveMaintenanceData";
import PredictionTimeline from "./components/PredictionTimeline.vue";
import PredictionDetailDrawer from "./components/PredictionDetailDrawer.vue";
import ResourceHealthCard from "./components/ResourceHealthCard.vue";
import type { Prediction, HealthStatus, PredictionHorizon } from "@/types/ai-intelligence";

const {
  store,
  router,
  statCards,
  columns,
  paginationConfig,
  selectedPrediction,
  showDetail,
} = usePredictiveMaintenanceData();

const { t } = useI18n();
const timelineCollapsed = ref(false);

// ── Filters (TFO Filter Section) — narrow the predictions table ────────────────
const resourceFilter = ref<string[]>([]);
const statusFilter = ref<HealthStatus[]>([]);
const horizonFilter = ref<PredictionHorizon[]>([]);

const resourceOptions = computed<SelectOption[]>(() =>
  ["cpu", "memory", "disk", "network", "pod", "node"].map((r) => ({ label: r, value: r })),
);
const statusOptions = computed<SelectOption[]>(() =>
  (["healthy", "warning", "degrading", "critical", "failing"] as HealthStatus[]).map((s) => ({
    label: s,
    value: s,
  })),
);
const horizonOptions = computed<SelectOption[]>(() =>
  (["1h", "6h", "24h", "7d"] as PredictionHorizon[]).map((h) => ({ label: h, value: h })),
);

const filteredPredictions = computed<Prediction[]>(() =>
  store.predictions.filter(
    (p) =>
      (resourceFilter.value.length === 0 || resourceFilter.value.includes(p.resourceType)) &&
      (statusFilter.value.length === 0 || statusFilter.value.includes(p.healthStatus)) &&
      (horizonFilter.value.length === 0 ||
        horizonFilter.value.includes(p.horizon as PredictionHorizon)),
  ),
);
</script>

<template>
  <div class="predictive-maintenance-view">
    <!-- Page Header -->
    <TfoPageHeader
      :title="t('aiIntelligence.predictive.title')"
      :subtitle="t('aiIntelligence.predictive.subtitle')"
      icon="carbon:forecast-hail"
    />

    <!-- Stat Panels -->
    <div class="grid grid--stats">
      <TfoStatCard
        v-for="card in statCards"
        :key="card.label"
        v-bind="card"
      />
    </div>

    <!-- Filter (TFO Filter Section) — after the stat panel, before the graph -->
    <TfoFilterSection
      :title="t('aiIntelligence.predictive.filter.title')"
      icon="filter"
    >
      <div class="filter-row">
        <TfoSelect
          v-model:value="resourceFilter"
          multiple
          clearable
          :options="resourceOptions"
          :placeholder="t('aiIntelligence.predictive.filter.allResources')"
          class="predictive-filter__select"
        />
        <TfoSelect
          v-model:value="statusFilter"
          multiple
          clearable
          :options="statusOptions"
          :placeholder="t('aiIntelligence.predictive.filter.allStatuses')"
          class="predictive-filter__select"
        />
        <TfoSelect
          v-model:value="horizonFilter"
          multiple
          clearable
          :options="horizonOptions"
          :placeholder="t('aiIntelligence.predictive.filter.allHorizons')"
          class="predictive-filter__select"
        />
      </div>
    </TfoFilterSection>

    <!-- Prediction Timeline (TFO Graph — after the filter) -->
    <TfoSectionCard
      :title="t('aiIntelligence.predictive.timeline.title')"
      icon="carbon:chart-timeline-variant"
      v-model:collapsed="timelineCollapsed"
    >
      <PredictionTimeline
        :data="store.timeline"
        :loading="store.predictionsLoading"
      />
    </TfoSectionCard>

    <!-- Resource Health Cards -->
    <TfoCard
      v-if="store.healthScores.length"
      :title="t('aiIntelligence.predictive.resourceHealth.title')"
      icon="carbon:health-cross"
      style="margin-top: 16px"
    >
      <div class="health-grid">
        <ResourceHealthCard
          v-for="hs in store.healthScores"
          :key="`${hs.resourceType}-${hs.resourceIdentifier}`"
          :health-score="hs"
        />
      </div>
    </TfoCard>

    <!-- Predictions Table -->
    <TfoDataTable
      :title="t('aiIntelligence.predictive.recentPredictions.title')"
      icon="carbon:forecast-hail"
      :columns="columns"
      :data="filteredPredictions"
      :loading="store.predictionsLoading"
      :scroll-x="900"
      size="small"
      show-count
      :count-label="t('aiIntelligence.shared.records')"
      exportable
      export-filename="ai-predictions"
      style="margin-top: 16px"
    >
      <template #actions>
        <NButton
          size="small"
          @click="router.push('/ai/predictive/models')"
        >
          <template #icon>
            <TfoIcon icon="carbon:model" />
          </template>
          {{ t('aiIntelligence.predictive.actions.manageModels') }}
        </NButton>
      </template>
    </TfoDataTable>

    <PredictionDetailDrawer
      v-model:show="showDetail"
      :prediction="selectedPrediction"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/ai-intelligence/predictive-maintenance/index.scss"></style>
