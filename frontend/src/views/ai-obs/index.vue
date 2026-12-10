<script setup lang="ts">
// AI Observability — LLM traces list. Thin orchestrator: all state lives in
// useAiObsData; each section is a self-contained component.
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { NButton } from "naive-ui";
import { TfoPageHeader, TfoIcon } from "@/platform";
import {
  AiObsStatPanels,
  AiObsFilter,
  AiObsTracesTable,
  AiObsTracesTrend,
} from "./components";
import { useAiObsData } from "./useAiObsData";

const { t } = useI18n();
const router = useRouter();

const {
  loading,
  filteredTraces,
  filterState,
  modelOptions,
  mappedStatCards,
  handleFilterUpdate,
  applyFilters,
  resetFilters,
} = useAiObsData();

function openFlame(traceId: string) {
  router.push(`/signals/ai-obs/traces/flame/${traceId}`);
}

function openDetail(traceId: string) {
  router.push(`/signals/ai-obs/traces/${traceId}`);
}
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('aiObs.title')"
      :subtitle="t('aiObs.subtitle')"
      icon="carbon:machine-learning-model"
    >
      <template #actions>
        <NButton size="small" quaternary @click="router.push('/signals/ai-obs/traces/flame')">
          <template #icon><TfoIcon icon="carbon:chart-stacked" /></template>
          {{ t("aiObs.nav.flameGraph") }}
        </NButton>
      </template>
    </TfoPageHeader>

    <AiObsStatPanels :stat-cards="mappedStatCards" />

    <AiObsFilter
      :filter-state="filterState"
      :model-options="modelOptions"
      @update:filter="handleFilterUpdate"
      @apply="applyFilters"
      @refresh="resetFilters"
    />

    <AiObsTracesTrend :traces="filteredTraces" :loading="loading" />

    <AiObsTracesTable
      :traces="filteredTraces"
      :loading="loading"
      @view-flame="openFlame"
      @view-detail="openDetail"
    />
  </div>
</template>
