<script setup lang="ts">
// Trace Detail — thin orchestrator.
// All state/data logic lives in useTraceDetail; all heavy sections are
// split into self-contained components under ./components/.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";
import { NTag } from "naive-ui";
import {
  TfoIcon,
  TfoEmptyState,
  TfoSpinner,
  TfoCard,
  TfoPageHeader,
  TfoButton,
} from "@/platform";
import { useTraceDetail, type TraceDetailTab } from "./useTraceDetail";
import TraceDetailStatPanels from "./components/TraceDetailStatPanels.vue";
import TraceNodeGraphCard from "./components/TraceNodeGraphCard.vue";
import TraceWaterfallView from "./components/TraceWaterfallView.vue";
import TraceFlameGraphView from "./components/TraceFlameGraphView.vue";
import TraceStackTraces from "./components/TraceStackTraces.vue";
import TraceRelatedLogsTab from "./components/TraceRelatedLogsTab.vue";
import TraceSpanDetailDrawer from "./components/TraceSpanDetailDrawer.vue";
import TraceLogDetailDrawer from "./components/TraceLogDetailDrawer.vue";

const { t } = useI18n();
const route = useRoute();
const router = useRouter();

const props = withDefaults(
  defineProps<{ initialTab?: TraceDetailTab }>(),
  { initialTab: "waterfall" },
);

const traceId = computed(() => route.params.traceId as string);

const {
  tracesStore,
  appStore,
  trace,
  loading,
  logs,
  sortedSpans,
  traceDuration,
  traceStats,
  relatedLogsTotalCount,
  relatedLogsErrorCount,
  selectedLog,
  showSpanDrawer,
  showLogDrawer,
  flattenedAggTree,
  toggleAggNode,
  expandAllAgg,
  collapseAllAgg,
  getAggPosition,
  getSpanColor,
  flameGraphLevels,
  tooltipSize,
  tooltipColors,
  selectSpan,
  handleLogRowClick,
  clearSelectedLog,
  logColumns,
} = useTraceDetail({ traceId, initialTab: props.initialTab });

function goBack() {
  router.push("/signals/apm/traces");
}
</script>

<template>
  <div class="trace-detail-page">
    <!-- Header -->
    <TfoPageHeader
      :title="t('telemetry.traces.traceDetails')"
      icon="flow"
    >
      <template #prepend>
        <TfoButton
          variant="ghost"
          @click="goBack"
        >
          <template #icon-left>
            <TfoIcon icon="arrow-left" />
          </template>
          {{ t('telemetry.traces.back') }}
        </TfoButton>
      </template>
      <template #subtitle>
        <span class="trace-id mono">{{ traceId }}</span>
        <template v-if="trace">
          <n-tag
            type="info"
            size="small"
          >
            {{ trace.rootSpan?.serviceName }}
          </n-tag>
          <span class="operation">{{ trace.rootSpan?.name }}</span>
        </template>
      </template>
    </TfoPageHeader>

    <TfoSpinner v-if="loading" :label="t('common.loading')" />
    <TfoEmptyState
      v-else-if="!trace"
      icon="flow"
      :title="t('telemetry.traces.traceNotFound')"
    />

    <template v-else>
      <!-- Stats (trace + related logs) -->
      <TraceDetailStatPanels
        :trace-stats="traceStats"
        :related-logs-total-count="relatedLogsTotalCount"
        :related-logs-error-count="relatedLogsErrorCount"
        :has-logs="logs.length > 0"
      />

      <!-- Node Graph -->
      <TraceNodeGraphCard
        v-if="trace.spans.length"
        :spans="trace.spans"
        :trace-duration="traceDuration"
        :service-count="trace.services.length"
      />

      <!-- Span Waterfall -->
      <TfoCard
        :title="t('telemetry.traces.spanWaterfall')"
        icon="carbon:chart-waterfall"
        class="viz-section viz-section--waterfall"
      >
        <template #actions>
          <span
            v-if="sortedSpans.length"
            class="tfo-badge is-info"
          >{{ t('telemetry.traces.spansCount', { n: sortedSpans.length }) }}</span>
        </template>
        <TfoEmptyState
          v-if="!flattenedAggTree.length"
          icon="carbon:chart-waterfall"
          :title="t('telemetry.traces.noSpanData')"
          :body="t('telemetry.traces.noSpanDataBody')"
        />
        <div
          v-else
          class="viz-waterfall-scroll"
        >
          <TraceWaterfallView
            :nodes="flattenedAggTree"
            :trace-duration="traceDuration"
            :span-color="getSpanColor"
            :position="getAggPosition"
            @span-click="(s) => selectSpan(s)"
            @toggle-node="(id) => toggleAggNode(id)"
            @expand-all="expandAllAgg"
            @collapse-all="collapseAllAgg"
          />
        </div>
      </TfoCard>

      <!-- Flame Graph -->
      <TfoCard
        :title="t('telemetry.traces.flameGraph')"
        icon="carbon:chart-stacked"
        class="viz-section viz-section--flame"
      >
        <template #actions>
          <span
            v-if="sortedSpans.length"
            class="tfo-badge is-info"
          >{{ t('telemetry.traces.spansCount', { n: sortedSpans.length }) }}</span>
        </template>
        <TfoEmptyState
          v-if="!flameGraphLevels.length"
          icon="carbon:chart-stacked"
          :title="t('telemetry.traces.noSpanData')"
          :body="t('telemetry.traces.noSpanDataBody')"
        />
        <TraceFlameGraphView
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
      </TfoCard>

      <!-- Stack Traces (directly below the flame graph) -->
      <TraceStackTraces :spans="sortedSpans" />

      <!-- Related Logs -->
      <TfoCard
        :title="t('telemetry.traces.relatedLogs')"
        icon="carbon:catalog"
        class="viz-section"
      >
        <template #actions>
          <span
            v-if="logs.length"
            class="tfo-badge is-info"
          >{{ t('telemetry.traces.logsCount', { n: logs.length }) }}</span>
        </template>
        <TfoEmptyState
          v-if="!logs.length"
          icon="carbon:catalog"
          :title="t('telemetry.traces.noRelatedLogs')"
          :body="t('telemetry.traces.noRelatedLogsBody')"
        />
        <TraceRelatedLogsTab
          v-else
          :columns="logColumns"
          :logs="logs"
          @row-click="(l) => handleLogRowClick(l)"
        />
      </TfoCard>

      <!-- Span Detail Panel -->
      <TraceSpanDetailDrawer
        :show="showSpanDrawer"
        :span="tracesStore.selectedSpan"
        :trace-id="traceId"
        @update:show="(v) => { if (!v) selectSpan(null) }"
      />

      <!-- Log Detail Panel -->
      <TraceLogDetailDrawer
        :show="showLogDrawer"
        :log="selectedLog"
        @update:show="(v) => { if (!v) clearSelectedLog() }"
      />
    </template>
  </div>
</template>
