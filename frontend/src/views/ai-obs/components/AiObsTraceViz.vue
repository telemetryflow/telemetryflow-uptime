<script setup lang="ts">
/**
 * AiObsTraceViz — reusable trace visualization for one AI-Obs trace id:
 * Waterfall + Flame Graph + Stack Traces (Stack Profile Over Time LLM10001 +
 * Call Stacks). Self-contained: fetches the trace via useAiObsTraceDetail. Used
 * by the trace detail page and the Playground completion popup's "Traces" tab.
 * Span clicks are emitted so the host decides how to open span detail.
 */
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { TfoSectionCard, TfoEmptyState, TfoSpinner } from "@/platform";
import AiObsTraceWaterfallView from "./AiObsTraceWaterfallView.vue";
import AiObsFlameGraphView from "./AiObsFlameGraphView.vue";
import AiObsStackTraces from "./AiObsStackTraces.vue";
import { useAiObsTraceDetail } from "../useAiObsTraceDetail";

const props = defineProps<{
  traceId: string;
  /**
   * Fetch the trace/spans WITHOUT the global time-range window (backend falls
   * back to its live now-based 24h default). Set for a FRESH trace — e.g. the
   * Playground completion popup — so just-created spans are not filtered out by
   * the picker's snapshotted `toTime`.
   */
  windowless?: boolean;
}>();
const emit = defineEmits<{ "span-click": [spanId: string] }>();

const { t } = useI18n();
const d = useAiObsTraceDetail(
  () => props.traceId,
  { windowless: props.windowless },
);

const waterfallCollapsed = ref(false);
const flameCollapsed = ref(false);
</script>

<template>
  <div class="ai-obs-trace-viz">
    <TfoSpinner
      v-if="d.loading.value && !d.spans.value.length"
      :label="t('aiObs.detail.loading')"
    />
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
          @span-click="(s) => emit('span-click', s.spanId)"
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
          @span-click="(s) => emit('span-click', s.spanId)"
        />
      </TfoSectionCard>

      <!-- Stack Traces — Stack Profile Over Time (LLM10001) + Call Stacks -->
      <AiObsStackTraces :spans="d.sortedSpans.value" :loading="d.loading.value" />
    </template>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/ai-obs/trace-viz.scss"></style>
