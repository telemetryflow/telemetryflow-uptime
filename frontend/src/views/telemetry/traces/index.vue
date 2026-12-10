<script setup lang="ts">
// Traces page — thin orchestrator.
//
// All data logic (stats fetching, chart derivation, auto-refresh, filter
// handlers, time-range sync) lives in ./useTracesData. Each visual section
// is a self-contained component. This file only wires them together.
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import TfoSidebarLayout from "@/platform/components/layout/TfoSidebarLayout.vue";
import TfoCard from "@/platform/components/cards/TfoCard.vue";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import {
  TraceFilterSidebar,
  TracesStatPanels,
  TracesListSection,
  TraceScatterPlot,
  TraceHeatmap,
} from "./components";
import { useTracesData } from "./useTracesData";
import { useTracesStore } from "@/store";
import TracesTabNav from "./components/TracesTabNav.vue";

const { t } = useI18n();

const latencyChartsCollapsed = ref(false);
const router = useRouter();
const tracesStore = useTracesStore();
const {
  mappedStatCards,
  scatterLegendSeries,
  heatmapOverride,
  heatmapLegendSeries,
  handleFilterUpdate,
  handleServiceChange,
  handleFindTraces,
} = useTracesData();

function handleTraceClick(traceId: string) {
  router.push(`/traces/${traceId}`);
}
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('telemetry.traces.title')"
      :subtitle="t('telemetry.traces.subtitle')"
    />

    <TracesTabNav />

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

      <TracesStatPanels :stat-cards="mappedStatCards" />

      <TfoSectionCard
        :title="t('telemetry.traces.sectionLatencyAnalysis')"
        icon="chart-scatter"
        v-model:collapsed="latencyChartsCollapsed"
      >
        <div class="grid grid--2" style="align-items: start; gap: 16px">
          <TraceScatterPlot
            :scatter-data="tracesStore.scatterData"
            :legend-series="scatterLegendSeries"
          />
          <TraceHeatmap
            :heatmap-override="heatmapOverride"
            :legend-series="heatmapLegendSeries"
          />
        </div>
      </TfoSectionCard>

      <TracesListSection
        :traces="tracesStore.filteredTraces"
        :loading="tracesStore.loading"
        :filtered-count="tracesStore.filteredTraces.length"
        @trace-click="handleTraceClick"
      />
    </TfoSidebarLayout>
  </div>
</template>
