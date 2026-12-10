<script setup lang="ts">
import { ref, computed, h } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { NTag, NButton } from "naive-ui";
import { TfoIcon, TfoBadge } from "@/platform";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import TfoTableActions from "@/platform/components/tables/TfoTableActions.vue";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import type { EChartsOption } from "echarts";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import { TfoFilterSection, TfoCard, TfoSectionCard, TfoSelect, timeCell, TFO_PAGE_SIZES, TFO_DEFAULT_PAGE_SIZE } from "@/platform";
import { useAppStore, useLogsStore } from "@/store";
import type { LogRecord } from "@/types";
import { LOG_SOURCE_LABELS, LOG_SOURCE_COLORS } from "@/types";
import {
  levelColors,
  calculateTrend,
  createStatPanelWithTrendAndTimeRange,
  createStatPanelWithTimeRange,
  STAT_PANEL_ICONS,
  type StatPanelConfig,
} from "@/utils";
import FieldsSidebar from "./FieldsSidebar.vue";
import QueryBar from "./QueryBar.vue";
import FilterPills from "./FilterPills.vue";
import LogsExpandedRow from "./LogsExpandedRow.vue";

const router = useRouter();
const { t } = useI18n();
const appStore = useAppStore();
const logsStore = useLogsStore();

const histogramCollapsed = ref(false);
const volumeChartType = ref<"line" | "bar" | "area" | "stacked-bar">("bar");

const levelOptions = computed(() => [
  { label: t("telemetry.logs.levels.trace"), value: "trace" },
  { label: t("telemetry.logs.levels.debug"), value: "debug" },
  { label: t("telemetry.logs.levels.info"), value: "info" },
  { label: t("telemetry.logs.levels.warn"), value: "warn" },
  { label: t("telemetry.logs.levels.error"), value: "error" },
  { label: t("telemetry.logs.levels.fatal"), value: "fatal" },
]);

// Expandable row tracking
const expandedRowKeys = ref<string[]>([]);

// Pagination
const currentPage = ref(1);
const pageSize = ref(TFO_DEFAULT_PAGE_SIZE);

const paginationConfig = computed(() => ({
  page: currentPage.value,
  pageSize: pageSize.value,
  itemCount: tableData.value.length,
  showSizePicker: true,
  pageSizes: [...TFO_PAGE_SIZES],
  onUpdatePage: (page: number) => {
    currentPage.value = page;
  },
  onUpdatePageSize: (size: number) => {
    pageSize.value = size;
    currentPage.value = 1;
  },
}));

const columns = computed(() => [
  {
    type: "expand" as const,
    expandable: () => true,
    renderExpand: (row: LogRecord) => {
      return h(LogsExpandedRow, { log: row });
    },
  },
  {
    title: t("telemetry.logs.discover.colTimestamp"),
    subtitle: t("telemetry.logs.discover.colTimestampSub"),
    key: "timestamp",
    width: 180,
    sorter: (a: LogRecord, b: LogRecord) => a.timestamp - b.timestamp,
    render: (row: LogRecord) => timeCell(row.timestamp),
  },
  {
    title: t("telemetry.logs.discover.colLevel"),
    subtitle: t("telemetry.logs.discover.colLevelSub"),
    key: "severityText",
    width: 90,
    align: "center" as const,
    sorter: (a: LogRecord, b: LogRecord) => a.severityNumber - b.severityNumber,
    render: (row: LogRecord) => {
      const style = levelColors[row.severityText] || levelColors.info;
      return h(
        NTag,
        {
          size: "small",
          bordered: false,
          style: {
            backgroundColor: style.bg,
            color: style.color,
            fontWeight: "700",
          },
        },
        () => row.severityText.toUpperCase(),
      );
    },
  },
  {
    title: t("telemetry.logs.discover.colService"),
    subtitle: t("telemetry.logs.discover.colServiceSub"),
    key: "service",
    width: 180,
    align: "center" as const,
    sorter: (a: LogRecord, b: LogRecord) =>
      (a.resource?.["service.name"] || "").localeCompare(
        b.resource?.["service.name"] || "",
      ),
    render: (row: LogRecord) =>
      h(
        NTag,
        { size: "small", type: "info" },
        () => row.resource?.["service.name"] || "-",
      ),
  },
  {
    title: t("telemetry.logs.discover.colSource"),
    subtitle: t("telemetry.logs.discover.colSourceSub"),
    key: "scopeName",
    width: 270,
    ellipsis: { tooltip: true },
    align: "center" as const,
    sorter: (a: LogRecord, b: LogRecord) =>
      (a.scopeName || "").localeCompare(b.scopeName || ""),
    render: (row: LogRecord) => {
      const source = row.scopeName || "";
      const label = LOG_SOURCE_LABELS[source] || source || t("telemetry.logs.discover.sourceApplication");
      const color = LOG_SOURCE_COLORS[source] || "#18a058";
      return h(
        NTag,
        {
          size: "small",
          bordered: false,
          round: true,
          style: {
            backgroundColor: `${color}20`,
            color,
            fontWeight: "600",
          },
        },
        () => label,
      );
    },
  },
  {
    title: t("telemetry.logs.discover.colMessage"),
    subtitle: t("telemetry.logs.discover.colMessageSub"),
    key: "body",
    ellipsis: { tooltip: true },
    sorter: (a: LogRecord, b: LogRecord) => a.body.localeCompare(b.body),
    render: (row: LogRecord) => h("span", { class: "log-message" }, row.body),
  },
  {
    title: t("telemetry.logs.discover.colAction"),
    key: "actions",
    width: 100,
    fixed: "right" as const,
    align: "center" as const,
    render: (row: LogRecord) =>
      h(TfoTableActions, {
        actions: [
          {
            key: "view",
            icon: "launch",
            label: t("telemetry.logs.discover.openInNewTab"),
          },
        ],
        onAction: (key: string) => {
          if (key === "view") {
            handleViewDetails(row);
          }
        },
      }),
  },
]);

const tableData = computed(() => logsStore.kqlFilteredLogs);

// Chart data
const logVolumeBarSeries = computed(() => {
  if (logsStore.volumeData.length === 0) return [];
  return [
    {
      name: t("telemetry.logs.levels.trace"),
      data: logsStore.volumeData.map((v) => v.byLevel?.trace || 0),
      color: levelColors.trace.color,
    },
    {
      name: t("telemetry.logs.levels.debug"),
      data: logsStore.volumeData.map((v) => v.byLevel?.debug || 0),
      color: levelColors.debug.color,
    },
    {
      name: t("telemetry.logs.levels.info"),
      data: logsStore.volumeData.map((v) => v.byLevel?.info || 0),
      color: levelColors.info.color,
    },
    {
      name: t("telemetry.logs.levels.warn"),
      data: logsStore.volumeData.map((v) => v.byLevel?.warn || 0),
      color: levelColors.warn.color,
    },
    {
      name: t("telemetry.logs.levels.error"),
      data: logsStore.volumeData.map((v) => v.byLevel?.error || 0),
      color: levelColors.error.color,
    },
    {
      name: t("telemetry.logs.levels.fatal"),
      data: logsStore.volumeData.map((v) => v.byLevel?.fatal || 0),
      color: levelColors.fatal.color,
    },
  ];
});

const logVolumeSeriesForLegend = computed(() => {
  if (logsStore.volumeData.length === 0) return [];
  const timestamps = logsStore.volumeData.map((v) => v.timestamp);
  return logVolumeBarSeries.value.map((s) => ({
    name: s.name,
    color: s.color,
    data: s.data.map(
      (value, index) => [timestamps[index] || 0, value] as [number, number],
    ),
  }));
});

// Stats — use stats.bySeverity (same source as stats.totalLogs) for consistency
const totalLogsCount = computed(
  () => logsStore.stats.totalLogs || logsStore.totalLogs,
);
const servicesCount = computed(
  () => logsStore.stats.serviceCount || logsStore.services.length,
);
const traceLogsCount = computed(() => logsStore.distributionByLevel.trace);
const debugLogsCount = computed(() => logsStore.distributionByLevel.debug);
const infoLogsCount = computed(() => logsStore.distributionByLevel.info);
const warnLogsCount = computed(() => logsStore.distributionByLevel.warn);
const errorLogsCount = computed(() => logsStore.distributionByLevel.error);
const fatalLogsCount = computed(() => logsStore.distributionByLevel.fatal);

// Real trends from previous period (no fake/simulated trends)
const prevSeverity = computed(() => logsStore.previousNormalizedBySeverity);
const hasPrevData = computed(
  () => logsStore.previousStats.totalLogs > 0 || prevSeverity.value !== null,
);

const totalLogsTrend = computed(() =>
  hasPrevData.value
    ? calculateTrend(totalLogsCount.value, logsStore.previousStats.totalLogs)
    : 0,
);
const traceLogsTrend = computed(() =>
  hasPrevData.value
    ? calculateTrend(traceLogsCount.value, prevSeverity.value?.trace ?? 0)
    : 0,
);
const debugLogsTrend = computed(() =>
  hasPrevData.value
    ? calculateTrend(debugLogsCount.value, prevSeverity.value?.debug ?? 0)
    : 0,
);
const infoLogsTrend = computed(() =>
  hasPrevData.value
    ? calculateTrend(infoLogsCount.value, prevSeverity.value?.info ?? 0)
    : 0,
);
const warnLogsTrend = computed(() =>
  hasPrevData.value
    ? calculateTrend(warnLogsCount.value, prevSeverity.value?.warn ?? 0)
    : 0,
);
const errorLogsTrend = computed(() =>
  hasPrevData.value
    ? calculateTrend(errorLogsCount.value, prevSeverity.value?.error ?? 0)
    : 0,
);
const fatalLogsTrend = computed(() =>
  hasPrevData.value
    ? calculateTrend(fatalLogsCount.value, prevSeverity.value?.fatal ?? 0)
    : 0,
);

// Time range for stat panels
const timeRange = computed(() => appStore.globalTimeRange);

// Stat cards using global helpers
const levelStatCards = computed<StatPanelConfig[]>(() => [
  createStatPanelWithTrendAndTimeRange(
    {
      title: t("telemetry.logs.levels.trace"),
      value: traceLogsCount.value,
      icon: "debug",
      color: "info",
      size: "small",
    },
    traceLogsTrend.value,
    timeRange.value,
    false,
  ),
  createStatPanelWithTrendAndTimeRange(
    {
      title: t("telemetry.logs.levels.debug"),
      value: debugLogsCount.value,
      icon: "code",
      color: "primary",
      size: "small",
    },
    debugLogsTrend.value,
    timeRange.value,
    false,
  ),
  createStatPanelWithTrendAndTimeRange(
    {
      title: t("telemetry.logs.levels.info"),
      value: infoLogsCount.value,
      icon: "information",
      color: "success",
      size: "small",
    },
    infoLogsTrend.value,
    timeRange.value,
    false,
  ),
  createStatPanelWithTrendAndTimeRange(
    {
      title: t("telemetry.logs.levels.warn"),
      value: warnLogsCount.value,
      icon: "warning-alt",
      color: "warning",
      size: "small",
    },
    warnLogsTrend.value,
    timeRange.value,
    false,
  ),
  createStatPanelWithTrendAndTimeRange(
    {
      title: t("telemetry.logs.levels.error"),
      value: errorLogsCount.value,
      icon: "close-outline",
      color: "error",
      size: "small",
    },
    errorLogsTrend.value,
    timeRange.value,
    false,
  ),
  createStatPanelWithTrendAndTimeRange(
    {
      title: t("telemetry.logs.levels.fatal"),
      value: fatalLogsCount.value,
      icon: "error",
      color: "purple",
      size: "small",
    },
    fatalLogsTrend.value,
    timeRange.value,
    false,
  ),
]);

const summaryStatCards = computed<StatPanelConfig[]>(() => [
  createStatPanelWithTrendAndTimeRange(
    {
      title: t("telemetry.logs.discover.statTotalLogs"),
      value: totalLogsCount.value,
      icon: STAT_PANEL_ICONS.logs,
      color: "primary",
      size: "small",
    },
    totalLogsTrend.value,
    timeRange.value,
    false,
  ),
  createStatPanelWithTimeRange(
    {
      title: t("telemetry.logs.discover.statServices"),
      value: servicesCount.value,
      icon: "application",
      color: "info",
      size: "small",
    },
    timeRange.value,
  ),
]);

const activeFilterCount = computed(
  () =>
    logsStore.selectedLevels.length +
    logsStore.selectedServices.length +
    logsStore.selectedSources.length,
);

function handleLevelChange(levels: string[]) {
  logsStore.setSelectedLevels(levels as any);
  currentPage.value = 1;
  refetchWithFilters();
}

function handleServiceChange(services: string[]) {
  logsStore.setSelectedServices(services);
  currentPage.value = 1;
  refetchWithFilters();
}

const sourceOptions = computed(() =>
  logsStore.sources.map((s: string) => ({
    label: LOG_SOURCE_LABELS[s] || s || "Application",
    value: s,
  })),
);

function handleSourceChange(sources: string[]) {
  logsStore.setSelectedSources(sources);
  currentPage.value = 1;
  refetchWithFilters();
}

// containLabel: true agar y-axis label tidak terpotong.
// left/right hanya override; bottom & top dibiarkan ke default TfoChart
// (bottom: 86 sudah memperhitungkan dataZoom slider + legend).
const CHART_GRID = {
  containLabel: true,
  left: '20px',
  right: '30px',
  top: '30px',
} as const;

const logVolumeOption = computed<EChartsOption>(() => {
  if (volumeChartType.value === 'line' || volumeChartType.value === 'area') {
    return {
      xAxis: { type: 'time' },
      yAxis: { type: 'value' },
      series: logVolumeSeriesForLegend.value.map((s) => ({
        type: 'line' as const,
        name: s.name,
        data: s.data,
        itemStyle: s.color ? { color: s.color } : undefined,
        areaStyle: volumeChartType.value === 'area' ? {} : undefined,
        stack: 'volume',
        smooth: true,
      })),
    };
  }
  // Bar uses a `type:'time'` axis with [timestamp, value] pairs (same source as
  // the line/area branch) so the shared TfoChart tooltip renders the standard
  // `yyyy-mm-dd hh:mm:ss` header instead of a time-only category label.
  return {
    xAxis: { type: 'time' },
    yAxis: { type: 'value' },
    series: logVolumeSeriesForLegend.value.map((s) => ({
      type: 'bar' as const,
      name: s.name,
      data: s.data,
      itemStyle: s.color ? { color: s.color } : undefined,
      stack: 'volume',
    })),
  };
});

/** Re-fetch logs, volume, AND stats from backend with current filter state */
function refetchWithFilters() {
  const { start, end } = appStore.globalTimeRange;
  const query = logsStore.kqlQuery || undefined;
  logsStore.fetchLogs({ query, start, end });
  logsStore.fetchVolume(start, end);
  logsStore.fetchStats(start, end);
}

function handleViewDetails(row: LogRecord) {
  router.push(`/logs/${row.id}`);
}

function handleRowClick(row: LogRecord) {
  // Toggle expansion
  const index = expandedRowKeys.value.indexOf(row.id);
  if (index > -1) {
    expandedRowKeys.value.splice(index, 1);
  } else {
    expandedRowKeys.value.push(row.id);
  }
}
</script>

<template>
  <div class="discover-tab">
    <!-- Row 1: 6 log levels (each 1/6 width) -->
    <div class="logs-stats-levels">
      <TfoStatCard
        v-for="stat in levelStatCards"
        :key="stat.title"
        :label="stat.title"
        :value="stat.value"
        :icon="stat.icon"
        :accent="stat.accent ?? (stat.color && stat.color !== 'purple' ? (stat.color as any) : 'default')"
        :value-color="stat.valueColor"
      />
    </div>
    <!-- Row 2: Total Logs (1/2) + Services (1/2) -->
    <div class="logs-stats-summary">
      <TfoStatCard
        v-for="stat in summaryStatCards"
        :key="stat.title"
        :label="stat.title"
        :value="stat.value"
        :icon="stat.icon"
        :accent="stat.accent ?? (stat.color && stat.color !== 'purple' ? (stat.color as any) : 'default')"
        :value-color="stat.valueColor"
      />
    </div>

    <!-- Main Content with Sidebar -->
    <div class="discover-content">
      <!-- Fields Sidebar -->
      <FieldsSidebar />

      <!-- Main Content Area -->
      <div class="discover-main">
        <!-- Query Bar -->
        <TfoCard class="query-card">
          <QueryBar />

          <!-- Quick Filters — single-line compact row -->
          <TfoFilterSection :title="t('telemetry.logs.discover.filtersTitle')" icon="filter" collapsible>
            <template #actions>
              <TfoBadge :variant="activeFilterCount > 0 ? 'success' : 'error'">
                <span class="badge-number">{{ activeFilterCount }}</span>
              </TfoBadge>
              <div class="filter-buttons">
                <NButton type="primary" size="small" @click="refetchWithFilters">
                  <template #icon><TfoIcon icon="carbon:checkmark" /></template>
                  {{ t('common.apply') }}
                </NButton>
                <NButton ghost size="small" class="filter-btn-ghost" @click="refetchWithFilters">
                  <template #icon><TfoIcon icon="carbon:restart" /></template>
                  {{ t('common.refresh') }}
                </NButton>
              </div>
            </template>
            <TfoSelect
              :value="logsStore.selectedLevels"
              multiple
              :placeholder="t('telemetry.logs.discover.levelPlaceholder')"
              :options="levelOptions"
              class="filter-select-inline filter-tag-green"
              max-tag-count="responsive"
              size="small"
              clearable
              @update:value="handleLevelChange"
            />
            <TfoSelect
              :value="logsStore.selectedServices"
              multiple
              :placeholder="t('telemetry.logs.discover.servicePlaceholder')"
              :options="logsStore.services.map((s) => ({ label: s, value: s }))"
              class="filter-select-inline filter-select-wide filter-tag-cyan"
              :max-tag-count="1"
              :render-tag="undefined"
              size="small"
              clearable
              @update:value="handleServiceChange"
            />
            <TfoSelect
              :value="logsStore.selectedSources"
              multiple
              :placeholder="t('telemetry.logs.discover.sourcePlaceholder')"
              :options="sourceOptions"
              class="filter-select-inline filter-tag-purple"
              max-tag-count="responsive"
              size="small"
              clearable
              @update:value="handleSourceChange"
            />
            <span
              v-if="activeFilterCount > 0"
              class="filter-count-badge"
            >
              {{ t('telemetry.logs.discover.filtersActive', { n: activeFilterCount }) }}
            </span>
          </TfoFilterSection>
        </TfoCard>

        <!-- Time Histogram -->
        <!-- graphId: LOG10001 -->
        <TfoSectionCard
          :title="t('telemetry.logs.discover.sectionHistogram')"
          icon="chart-bar"
          v-model:collapsed="histogramCollapsed"
        >
          <TfoChartPanel
            v-model:chart-type="volumeChartType"
            :title="t('telemetry.logs.discover.volumeOverTime')"
            icon="chart-bar"
            :option="logVolumeOption"
            unit="logs"
            widget-id="LOG10001"
            signal="logs"
            :loading="logsStore.loading"
            :subtitle="t('telemetry.logs.discover.volumeOverTimeSubtitle')"
            show-query-bar
            :query-collapsed="true"
          />
        </TfoSectionCard>

        <!-- Logs Table -->
        <TfoDataTable
          :title="t('telemetry.logs.discover.logRecords')"
          :columns="columns"
          :data="tableData"
          :row-key="(row: any) => row.id"
          :loading="logsStore.loading"
          :scroll-x="1000"
          :pagination="paginationConfig"
          striped
          clickable
          exportable
          export-filename="logs"
          show-count
          class="logs-table-card"
          :count-label="t('telemetry.logs.discover.countLabel')"
          empty-icon="document"
          :empty-title="t('telemetry.logs.discover.emptyTitle')"
          :empty-description="t('telemetry.logs.discover.emptyDescription')"
          :expanded-row-keys="expandedRowKeys"
          @update:expanded-row-keys="
            (keys: Array<string | number>) =>
              (expandedRowKeys = keys.map(String))
          "
          @row-click="handleRowClick"
        />
      </div>
    </div>
  </div>
</template>
