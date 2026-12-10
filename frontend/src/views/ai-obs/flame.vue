<script setup lang="ts">
/**
 * flame.vue — AI Observability Flame Graph (with Stack Profiler built in).
 *
 * The single AI-Obs "Flame Graph" surface. After the stat row + filter, the
 * object order for a selected trace is:
 *   1. Trace Service Map — LLM trace topology node graph (shared TraceNodeGraphCard)
 *   2. Flame Graph    — aggregated flame for the selected trace (TfoTraceFlamegraph)
 *   3. Stack Traces   — Stack Profile Over Time + Call Stacks datatable
 *   4. Related Logs   — logs correlated to the trace id (datatable)
 *   5. LLM Traces     — traces datatable; a row action selects the trace above
 */
import { onMounted, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";
import { NButton } from "naive-ui";
import { useAppStore } from "@/store";
import {
  TfoPageHeader,
  TfoSectionCard,
  TfoIcon,
  TfoEmptyState,
  TfoSpinner,
} from "@/platform";
import {
  AiObsStatPanels,
  AiObsFilter,
  AiObsTracesTable,
  AiObsFlameGraphView,
  AiObsStackTraces,
  AiObsRelatedLogs,
} from "./components";
// Shared trace service-topology node graph (same component APM traces uses).
// AI-Obs spans are mapped to the generic Span shape in useAiObsFlame, so this
// renders the LLM trace's service/model topology verbatim.
import { TraceNodeGraphCard } from "@/views/telemetry/traces/components";
import { useAiObsData } from "./useAiObsData";
import { useAiObsFlame } from "./useAiObsFlame";

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const appStore = useAppStore();

const {
  loading: listLoading,
  filteredTraces,
  filterState,
  modelOptions,
  mappedStatCards,
  handleFilterUpdate,
} = useAiObsData();

const {
  selectedTraceId,
  loading,
  sortedSpans,
  relatedLogs,
  traceDuration,
  serviceCount,
  flameGraphLevels,
  getSpanColor,
  tooltipSize,
  tooltipColors,
  selectSpan,
  onSelectTrace,
} = useAiObsFlame();

function applyRouteParam() {
  const id = route.params.traceId;
  if (typeof id === "string" && id) onSelectTrace(id);
}

onMounted(applyRouteParam);
watch(() => route.params.traceId, applyRouteParam);

function handleSelect(traceId: string) {
  onSelectTrace(traceId);
  router.replace(`/signals/ai-obs/traces/flame/${traceId}`);
}
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('aiObs.flame.title')"
      :subtitle="t('aiObs.flame.subtitle')"
      icon="carbon:chart-stacked"
    >
      <template #actions>
        <NButton size="small" quaternary @click="router.push('/signals/ai-obs/traces')">
          <template #icon><TfoIcon icon="carbon:arrow-left" /></template>
          {{ t("aiObs.nav.traces") }}
        </NButton>
      </template>
    </TfoPageHeader>

    <AiObsStatPanels :stat-cards="mappedStatCards" />

    <AiObsFilter
      :filter-state="filterState"
      :model-options="modelOptions"
      @update:filter="handleFilterUpdate"
    />

    <template v-if="selectedTraceId">
      <!-- 1. Trace Service Map (node graph) — LLM trace topology -->
      <TfoSpinner v-if="loading" :label="t('aiObs.flame.loading')" />
      <TraceNodeGraphCard
        v-else-if="sortedSpans.length"
        :spans="sortedSpans"
        :trace-duration="traceDuration"
        :service-count="serviceCount"
      />

      <!-- 2. Flame Graph -->
      <TfoSectionCard
        :title="t('aiObs.flame.title')"
        icon="carbon:chart-stacked"
        class="viz-section viz-section--flame"
      >
        <template #actions>
          <NTag v-if="sortedSpans.length" size="small" round :bordered="false" type="info">
            {{ t("aiObs.flame.spansCount", { n: sortedSpans.length }) }}
          </NTag>
        </template>

        <TfoSpinner v-if="loading" :label="t('aiObs.flame.loading')" />
        <TfoEmptyState
          v-else-if="!flameGraphLevels.length"
          icon="carbon:chart-stacked"
          :title="t('aiObs.flame.noSpanTitle')"
          :body="t('aiObs.flame.noSpanBody')"
        />
        <AiObsFlameGraphView
          v-else
          :levels="flameGraphLevels"
          :trace-duration="traceDuration"
          :span-count="sortedSpans.length"
          :is-dark-mode="appStore.isDarkMode"
          :tooltip-size="tooltipSize"
          :tooltip-colors="tooltipColors"
          :span-color="getSpanColor"
          @span-click="(s) => selectSpan(s)"
        />
      </TfoSectionCard>

      <!-- 3. Stack Traces (Stack Profile Over Time + Call Stacks datatable) -->
      <AiObsStackTraces :spans="sortedSpans" :loading="loading" />

      <!-- 4. Related Logs (correlated to the trace id) -->
      <AiObsRelatedLogs :logs="relatedLogs" :loading="loading" />
    </template>

    <AiObsTracesTable
      :traces="filteredTraces"
      :loading="listLoading"
      @view-flame="handleSelect"
      @view-detail="(id) => router.push(`/signals/ai-obs/traces/${id}`)"
    />
  </div>
</template>
