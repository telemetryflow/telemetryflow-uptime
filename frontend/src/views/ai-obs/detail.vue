<script setup lang="ts">
/**
 * detail.vue — AI Observability trace detail (APM-grade).
 * Thin orchestrator: stat row → Waterfall + Flame (reused APM viz) → per-model
 * comparison table → span evidence drawer. All state in useAiObsTraceDetail.
 */
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";
import { NButton } from "naive-ui";
import { TfoPageHeader, TfoIcon, TfoSectionCard, TfoEmptyState, TfoSpinner } from "@/platform";
import {
  AiObsTraceStatPanels,
  AiObsTraceWaterfallView,
  AiObsFlameGraphView,
  AiObsModelComparisonTable,
  AiObsStackTraces,
  AiObsRelatedLogs,
  AiObsSpanDetailPanel,
} from "./components";
import { useAiObsTraceDetail } from "./useAiObsTraceDetail";

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

const traceId = computed(() => String(route.params.traceId ?? ""));
const d = useAiObsTraceDetail(() => traceId.value);

const waterfallCollapsed = ref(false);
const flameCollapsed = ref(false);
const spanDrawerOpen = ref(false);

function openSpan(spanId: string) {
  d.selectSpanById(spanId);
  spanDrawerOpen.value = true;
}
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('aiObs.detail.title')"
      :subtitle="t('aiObs.detail.subtitle', { id: traceId })"
      icon="carbon:machine-learning-model"
    >
      <template #actions>
        <NButton size="small" quaternary @click="router.push('/signals/ai-obs/traces')">
          <template #icon><TfoIcon icon="carbon:arrow-left" /></template>
          {{ t("aiObs.nav.traces") }}
        </NButton>
      </template>
    </TfoPageHeader>

    <AiObsTraceStatPanels :stats="d.stats.value" />

    <TfoSpinner v-if="d.loading.value && !d.spans.value.length" :label="t('aiObs.detail.loading')" />
    <TfoEmptyState
      v-else-if="d.error.value"
      icon="carbon:warning-alt"
      :title="t('aiObs.detail.errorTitle')"
      :body="d.error.value"
    />
    <template v-else>
      <TfoSectionCard
        :title="t('aiObs.detail.waterfall')"
        icon="carbon:chart-waterfall"
        v-model:collapsed="waterfallCollapsed"
      >
        <TfoEmptyState
          v-if="!d.flatNodes.value.length"
          icon="carbon:chart-waterfall"
          :title="t('aiObs.detail.noSpanTitle')"
          :body="t('aiObs.detail.noSpanBody')"
        />
        <AiObsTraceWaterfallView
          v-else
          :nodes="d.flatNodes.value"
          :trace-duration="d.traceDuration.value"
          :span-color="d.getSpanColor"
          :position="d.aggPosition.value"
          @span-click="(s) => openSpan(s.spanId)"
          @toggle-node="d.toggleAggNode"
          @expand-all="d.expandAllAgg"
          @collapse-all="d.collapseAllAgg"
        />
      </TfoSectionCard>

      <TfoSectionCard
        :title="t('aiObs.detail.flame')"
        icon="carbon:chart-stacked"
        v-model:collapsed="flameCollapsed"
      >
        <TfoEmptyState
          v-if="!d.flameGraphLevels.value.length"
          icon="carbon:chart-stacked"
          :title="t('aiObs.detail.noSpanTitle')"
          :body="t('aiObs.detail.noSpanBody')"
        />
        <AiObsFlameGraphView
          v-else
          :levels="d.flameGraphLevels.value"
          :trace-duration="d.traceDuration.value"
          :span-count="d.sortedSpans.value.length"
          :is-dark-mode="d.isDarkMode.value"
          :tooltip-size="d.tooltipSize"
          :tooltip-colors="d.tooltipColors.value"
          :span-color="d.getSpanColor"
          @span-click="(s) => openSpan(s.spanId)"
        />
      </TfoSectionCard>

      <AiObsModelComparisonTable
        :rows="d.comparisonRows.value"
        :loading="d.loading.value"
        @view-span="openSpan"
      />

      <!-- Stack Traces — Stack Profile Over Time + Call Stacks (APM parity) -->
      <AiObsStackTraces :spans="d.sortedSpans.value" :loading="d.loading.value" />

      <!-- Related Logs — logs correlated to this trace (APM parity) -->
      <AiObsRelatedLogs :logs="d.relatedLogs.value" :loading="d.loading.value" />
    </template>

    <AiObsSpanDetailPanel
      :show="spanDrawerOpen"
      :span="d.selectedRawSpan.value"
      :trace-id="traceId"
      @update:show="(v) => (spanDrawerOpen = v)"
    />
  </div>
</template>
