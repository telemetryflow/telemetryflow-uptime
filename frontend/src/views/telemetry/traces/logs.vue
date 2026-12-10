<script setup lang="ts">
/**
 * logs.vue — Trace Related Logs page (/apm/traces/logs).
 *
 * Standalone page that surfaces all logs correlated with traces.
 * Sections:
 *  1. Stat cards  — total logs, error count, warn count, info count
 *  2. Search      — filter logs by body, service, severity, trace ID
 *  3. Datatable   — TfoDataTable with title/icon, row click → log detail
 *  4. Log detail  — TraceLogDetailDrawer right-side panel
 */
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import { useTracesStore } from "@/store";
import {
  TfoPageHeader,
  TfoCard,
  TfoStatCard,
  TfoEmptyState,
  TfoSpinner,
  TfoIcon,
  TfoSelect,
  TfoTextInput,
} from "@/platform";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import TfoFilterSection from "@/platform/components/filters/TfoFilterSection.vue";
import TfoSidebarLayout from "@/platform/components/layout/TfoSidebarLayout.vue";
import {
  TraceFilterSidebar,
  TracesStatPanels,
  TraceLogDetailDrawer,
} from "./components";
import TracesTabNav from "./components/TracesTabNav.vue";
import { useTracesVisualizationPage } from "./useTracesVisualizationPage";

const { t } = useI18n();
const tracesStore = useTracesStore();

const {
  mappedStatCards,
  handleFilterUpdate,
  handleServiceChange,
  handleFindTraces,
  logs,
  logColumns,
  loading,
  relatedLogsTotalCount,
  relatedLogsErrorCount,
  showLogDrawer,
  selectedLog,
  handleLogRowClick,
  clearSelectedLog,
} = useTracesVisualizationPage("logs");

const searchQuery = ref("");

// Multi-select severity filter — options are built from the DISTINCT severity
// values actually present in the loaded logs, so they always match real data.
const severityFilter = ref<string[]>([]);

const severityOptions = computed(() => {
  const seen = new Set<string>();
  for (const log of logs.value) {
    const sev = log.severityText?.trim().toLowerCase();
    if (sev) seen.add(sev);
  }
  return [...seen]
    .sort()
    .map((sev) => ({ label: sev.toUpperCase(), value: sev }));
});

const filteredLogs = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();
  const sevs = severityFilter.value;
  return logs.value.filter((log) => {
    if (sevs.length) {
      const sev = log.severityText?.trim().toLowerCase() ?? "";
      if (!sevs.includes(sev)) return false;
    }
    if (!q) return true;
    return (
      log.body?.toLowerCase().includes(q) ||
      log.traceId?.toLowerCase().includes(q) ||
      (log.resource?.["service.name"] as string | undefined)?.toLowerCase().includes(q) ||
      log.severityText?.toLowerCase().includes(q)
    );
  });
});

const warnCount = computed(
  () => logs.value.filter((l) => l.severityText === "warn" || l.severityText === "warn" as string).length,
);
const infoCount = computed(
  () => logs.value.filter((l) => l.severityText === "info").length,
);
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('telemetry.traces.relatedLogs')"
      :subtitle="t('telemetry.traces.logsPageSubtitle')"
      icon="carbon:catalog"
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

      <!-- Trace stat panels row -->
      <TracesStatPanels :stat-cards="mappedStatCards" />

      <!-- Log stat cards -->
      <div class="grid grid--4">
        <TfoStatCard
          icon="carbon:catalog"
          accent="info"
          :label="t('telemetry.traces.totalLogs')"
          :value="relatedLogsTotalCount"
          value-color="#38bdf8"
        />
        <TfoStatCard
          icon="carbon:warning-alt-filled"
          accent="error"
          :label="t('telemetry.traces.errorFatal')"
          :value="relatedLogsErrorCount"
          value-color="#f87171"
        />
        <TfoStatCard
          icon="carbon:warning"
          accent="warning"
          :label="t('telemetry.traces.warn')"
          :value="warnCount"
          value-color="#fb923c"
        />
        <TfoStatCard
          icon="carbon:information"
          accent="success"
          :label="t('telemetry.traces.info')"
          :value="infoCount"
          value-color="#4ade80"
        />
      </div>

      <!-- Search + severity filter -->
      <TfoFilterSection :title="t('telemetry.traces.searchLogs')" icon="carbon:search">
        <div class="filter-row">
          <div class="filter-item">
            <label class="filter-label">
              <TfoIcon icon="carbon:chart-histogram" /> {{ t('telemetry.traces.fields.severity') }}
            </label>
            <TfoSelect
              v-model:value="severityFilter"
              :options="severityOptions"
              :placeholder="t('telemetry.traces.allSeverities')"
              multiple
              clearable
              size="small"
              class="filter-select"
            />
          </div>
          <div class="filter-item">
            <label class="filter-label">
              <TfoIcon icon="carbon:search" /> {{ t('common.search') }}
            </label>
            <TfoTextInput
              v-model:value="searchQuery"
              clearable
              size="small"
              class="filter-select"
              :placeholder="t('telemetry.traces.logsFilterPlaceholder')"
            />
          </div>
        </div>
      </TfoFilterSection>

      <!-- Logs datatable -->
      <TfoSpinner
        v-if="loading"
        :label="t('telemetry.traces.loadingLogs')"
      />
      <TfoEmptyState
        v-else-if="!logs.length"
        icon="carbon:catalog"
        :title="t('telemetry.traces.noRelatedLogs')"
        :body="t('telemetry.traces.noRelatedLogsSelectBody')"
      />
      <TfoDataTable
        v-else
        :title="t('telemetry.traces.relatedLogs')"
        :subtitle="t('telemetry.traces.logsTableSubtitle')"
        icon="carbon:catalog"
        show-count
        :count-label="t('telemetry.traces.logsCountLabel')"
        :columns="logColumns"
        :data="filteredLogs"
        :row-key="(row: any) => row.id"
        searchable
        :search-placeholder="t('telemetry.traces.searchLogsPlaceholder')"
        exportable
        export-filename="trace-related-logs"
        :scroll-x="900"
        clickable
        @row-click="(row: any) => handleLogRowClick(row)"
      />
    </TfoSidebarLayout>

    <!-- Log detail panel -->
    <TraceLogDetailDrawer
      :show="showLogDrawer"
      :log="selectedLog"
      @update:show="(v: boolean) => { if (!v) clearSelectedLog(); }"
    />
  </div>
</template>
