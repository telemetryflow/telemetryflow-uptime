<script setup lang="ts">
/**
 * waterfall.vue — Full independent Waterfall page (/apm/traces/waterfall).
 *
 * Sections:
 *  1. Stat panels   — APM trace KPIs (same set as /apm/traces)
 *  2. Node graph    — trace topology, visible once a trace is selected
 *  3. Traces list   — row click → selects trace for visualization
 *  4. Waterfall     — full-height scrollable gantt; min-height: 4000px
 *
 * Right panel: related-logs drawer (1100px) opened from the node-graph
 * "Logs" button.
 */
import { NDrawer, NDrawerContent } from "naive-ui";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { useAppStore, useTracesStore } from "@/store";
import {
  TfoPageHeader,
  TfoCard,
  TfoIcon,
  TfoEmptyState,
  TfoSpinner,
} from "@/platform";
import TfoSidebarLayout from "@/platform/components/layout/TfoSidebarLayout.vue";
import {
  TraceFilterSidebar,
  TracesStatPanels,
  TracesListSection,
  TraceNodeGraphCard,
  TraceWaterfallView,
  TraceRelatedLogsTab,
  TraceSpanDetailDrawer,
  TraceLogDetailDrawer,
} from "./components";
import { useTracesVisualizationPage } from "./useTracesVisualizationPage";
import { NButton } from "naive-ui";
import TracesTabNav from "./components/TracesTabNav.vue";

const { t } = useI18n();
const router = useRouter();
const appStore = useAppStore();
const tracesStore = useTracesStore();

const {
  mappedStatCards,
  handleFilterUpdate,
  handleServiceChange,
  handleFindTraces,
  // selection
  selectedTraceId,
  showLogsPanel,
  onSelectTrace,
  onViewLogs,
  closeLogsPanel,
  // trace detail
  trace,
  loading,
  sortedSpans,
  traceDuration,
  flattenedAggTree,
  getAggPosition,
  getSpanColor,
  toggleAggNode,
  expandAllAgg,
  collapseAllAgg,
  logs,
  logColumns,
  showSpanDrawer,
  showLogDrawer,
  selectedLog,
  selectSpan,
  handleLogRowClick,
  clearSelectedLog,
} = useTracesVisualizationPage("waterfall");
</script>

<template>
  <div class="page">
    <!-- Page header -->
    <TfoPageHeader
      :title="t('telemetry.traces.waterfall')"
      :subtitle="t('telemetry.traces.waterfallSubtitle')"
      icon="carbon:chart-waterfall"
    >
      <template #actions>
        <NButton
          size="small"
          quaternary
          @click="router.push('/signals/apm/traces')"
        >
          <template #icon><TfoIcon icon="carbon:arrow-left" /></template>
          {{ t('telemetry.traces.tracesNav') }}
        </NButton>
      </template>
    </TfoPageHeader>

    <TracesTabNav />

    <!-- Sidebar layout (matches traces index.vue exactly) -->
    <TfoSidebarLayout :collapsed="tracesStore.filterSidebarCollapsed">
      <template #sidebar>
        <TfoCard>
          <TraceFilterSidebar
            :services-with-count="tracesStore.servicesWithCount"
            :operations="tracesStore.operations"
            :filter-state="tracesStore.filterState"
            :loading="tracesStore.loading"
            @update:filter-state="handleFilterUpdate"
            @service-change="handleServiceChange"
            @find-traces="handleFindTraces"
          />
        </TfoCard>
      </template>

      <!-- Section 1: Stat panels (inside main, same as traces index) -->
      <TracesStatPanels :stat-cards="mappedStatCards" />

      <div class="viz-page__content">
        <!-- Sections 2 + 4 appear only when a trace is selected -->
        <template v-if="selectedTraceId">
          <!-- Section 2: Node graph -->
          <TfoSpinner
            v-if="loading"
            :label="t('telemetry.traces.loadingTrace')"
          />
          <TraceNodeGraphCard
            v-else-if="trace && trace.spans.length"
            :spans="trace.spans"
            :trace-duration="traceDuration"
            :service-count="trace.services.length"
          >
            <template #actions>
              <NButton
                size="small"
                type="info"
                secondary
                @click="onViewLogs(selectedTraceId)"
              >
                <template #icon><TfoIcon icon="carbon:document" /></template>
                {{ t('telemetry.traces.relatedLogs') }}
              </NButton>
              <NButton
                size="small"
                quaternary
                @click="router.push(`/signals/apm/traces/${selectedTraceId}`)"
              >
                <template #icon><TfoIcon icon="carbon:launch" /></template>
                {{ t('telemetry.traces.fullDetail') }}
              </NButton>
            </template>
          </TraceNodeGraphCard>
          <TfoEmptyState
            v-else-if="trace"
            icon="carbon:flow"
            :title="t('telemetry.traces.noServiceData')"
            :body="t('telemetry.traces.noServiceDataBody')"
          />

          <!-- Section 4: Waterfall (min-height 4000px, scrollable) -->
          <TfoCard
            :title="t('telemetry.traces.spanWaterfall')"
            icon="carbon:chart-waterfall"
            class="viz-section viz-section--waterfall"
          >
            <template #actions>
              <span
                v-if="sortedSpans.length"
                class="tfo-badge is-info"
              >
                {{ t('telemetry.traces.spansCount', { n: sortedSpans.length }) }}
              </span>
            </template>

            <TfoSpinner
              v-if="loading"
              :label="t('telemetry.traces.loadingSpans')"
            />
            <TfoEmptyState
              v-else-if="!flattenedAggTree.length"
              icon="carbon:chart-waterfall"
              :title="t('telemetry.traces.noSpanData')"
              :body="t('telemetry.traces.noSpanDataSelectedBody')"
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
        </template>

        <!-- Section 3: Traces list (always visible) -->
        <TracesListSection
          :traces="tracesStore.filteredTraces"
          :loading="tracesStore.loading"
          :filtered-count="tracesStore.filteredTraces.length"
          @trace-click="onSelectTrace"
        />
      </div>
    </TfoSidebarLayout>

    <!-- Span detail panel -->
    <TraceSpanDetailDrawer
      :show="showSpanDrawer"
      :span="tracesStore.selectedSpan"
      :trace-id="selectedTraceId"
      @update:show="(v) => { if (!v) selectSpan(null); }"
    />

    <!-- Log detail panel -->
    <TraceLogDetailDrawer
      :show="showLogDrawer"
      :log="selectedLog"
      @update:show="(v) => { if (!v) clearSelectedLog(); }"
    />

    <!-- Related logs right drawer -->
    <NDrawer
      v-model:show="showLogsPanel"
      :width="1100"
      placement="right"
      :close-on-esc="true"
    >
      <NDrawerContent
        :title="t('telemetry.traces.relatedLogs')"
        closable
        @close="closeLogsPanel"
      >
        <TfoSpinner
          v-if="loading"
          :label="t('telemetry.traces.loadingLogs')"
        />
        <TfoEmptyState
          v-else-if="!logs.length"
          icon="carbon:document"
          :title="t('telemetry.traces.noRelatedLogs')"
          :body="t('telemetry.traces.noRelatedLogsBody')"
        />
        <TraceRelatedLogsTab
          v-else
          :columns="logColumns"
          :logs="logs"
          @row-click="(l) => handleLogRowClick(l)"
        />
      </NDrawerContent>
    </NDrawer>
  </div>
</template>
