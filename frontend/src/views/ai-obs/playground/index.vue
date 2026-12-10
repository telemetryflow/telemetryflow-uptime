<script setup lang="ts">
// LLM Playground (Model Comparison). Thin orchestrator: all state lives in
// usePlayground; each section is a self-contained component. Stat row is first,
// then controls, then the comparison grid, chart, and table.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { TfoPageHeader, TfoButton, TfoIcon } from "@/platform";
import {
  PlaygroundStatRow,
  PlaygroundControls,
  PlaygroundComparisonGrid,
  PlaygroundResultsChart,
  PlaygroundResultsTable,
} from "./components";
import { usePlayground } from "./usePlayground";

const { t } = useI18n();
const router = useRouter();

const {
  providerOptions,
  providersLoading,
  contextOptions,
  prompt,
  selectedProviderIds,
  contexts,
  running,
  canRun,
  results,
  stats,
  run,
  runComparison,
  tabs,
  activeTabId,
  newTab,
  selectTab,
  closeTab,
  history,
  restoreFromHistory,
  clearHistory,
  exportActiveMarkdown,
  exportActiveJson,
  exportActiveDoc,
  exportActiveRtf,
} = usePlayground();

// The Playground span writer stores each run's trace_id as the dash-stripped
// runId (PlaygroundRunner emitChatCompletion). Navigate to the trace detail
// using that same normalized id so the compared model spans resolve.
const evidenceTraceId = computed(() =>
  run.value ? run.value.runId.replace(/-/g, "") : "",
);

function viewTraceEvidence() {
  if (evidenceTraceId.value) {
    router.push(`/signals/ai-obs/traces/${evidenceTraceId.value}`);
  }
}
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('aiObsPlayground.title')"
      :subtitle="t('aiObsPlayground.subtitle')"
      icon="carbon:compare"
    >
      <template v-if="run" #actions>
        <TfoButton variant="secondary" size="sm" @click="viewTraceEvidence">
          <template #icon-left><TfoIcon icon="carbon:chart-waterfall" /></template>
          {{ t('aiObsPlayground.viewTraceEvidence') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <PlaygroundStatRow
      :models-compared="stats.modelsCompared"
      :fastest-model="stats.fastestModel"
      :fastest-latency-ms="stats.fastestLatencyMs"
      :cheapest-model="stats.cheapestModel"
      :total-cost="stats.totalCost"
    />

    <PlaygroundControls
      :prompt="prompt"
      :selected-provider-ids="selectedProviderIds"
      :contexts="contexts"
      :provider-options="providerOptions"
      :context-options="contextOptions"
      :providers-loading="providersLoading"
      :running="running"
      :can-run="canRun"
      :has-run="!!run"
      :tabs="tabs"
      :active-tab-id="activeTabId"
      :history="history"
      @update:prompt="(v) => (prompt = v)"
      @update:selected-provider-ids="(v) => (selectedProviderIds = v)"
      @update:contexts="(v) => (contexts = v)"
      @run="runComparison"
      @new-tab="newTab"
      @select-tab="selectTab"
      @close-tab="closeTab"
      @restore-history="restoreFromHistory"
      @clear-history="clearHistory"
      @export-markdown="exportActiveMarkdown"
      @export-json="exportActiveJson"
      @export-doc="exportActiveDoc"
      @export-rtf="exportActiveRtf"
    />

    <PlaygroundComparisonGrid :results="results" :running="running" :trace-id="evidenceTraceId" />
    <PlaygroundResultsChart :results="results" :loading="running" />
    <PlaygroundResultsTable :rows="results" :loading="running" :trace-id="evidenceTraceId" />
  </div>
</template>
