<script setup lang="ts">
import { ref, computed, onMounted, watch, h } from "vue";
import { useI18n } from "vue-i18n";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { NTag } from "naive-ui";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import TfoTableActions from "@/platform/components/tables/TfoTableActions.vue";
import TfoVolumeBars from "@/platform/components/charts/TfoVolumeBars.vue";
import { useAppStore, useLogsStore, useAlertsStore } from "@/store";
import AlertRuleFormModal from "@/views/alerts/components/AlertRuleFormModal.vue";
import LogsPatternsStats from "./LogsPatternsStats.vue";
import { TfoFacetSidebar } from "@/platform";
import LogsPatternsDetail from "./LogsPatternsDetail.vue";
import {
  levelColors,
  createStatPanelWithTimeRange,
  STAT_PANEL_ICONS,
  type StatPanelConfig,
} from "@/utils";
import type {
  LogLevel,
  PatternFacet,
  LogPatternDetail,
  AlertCondition,
  AlertSeverity,
  AlertRule,
} from "@/types";
import type { LogAlertRule } from "@/types/log";
import type { DataTableColumn } from "naive-ui";

const { t } = useI18n();
const appStore = useAppStore();
const logsStore = useLogsStore();
const alertsStore = useAlertsStore();

// Alert modal state
const showAlertModal = ref(false);
const editingAlertRule = ref<AlertRule | null>(null);
const alertInitialQuery = ref("");
const alertInitialName = ref("");
const alertInitialDescription = ref("");

const SYMBOL_TO_WORD: Record<string, AlertCondition["operator"]> = {
  ">": "gt",
  ">=": "gte",
  "<": "lt",
  "<=": "lte",
  "==": "eq",
  "=": "eq",
  "!=": "neq",
  gt: "gt",
  gte: "gte",
  lt: "lt",
  lte: "lte",
  eq: "eq",
  neq: "neq",
};

// State
const loading = ref(false);
const selectedPattern = ref<LogPatternDetail | null>(null);
const facetSidebarCollapsed = ref(false);
const facetSearchQuery = ref("");
// Lowercased keys — TfoFacetSidebar checks `expandedFacets.has(name.toLowerCase())`.
const expandedFacets = ref<Set<string>>(new Set(["service", "status"]));
const selectedFacets = ref<Record<string, string[]>>({ service: [], status: [] });

// ── Pattern/alert helpers ────────────────────────────────────────────────────

function findRuleForPattern(pattern: LogPatternDetail) {
  return logsStore.logAlertRules.find(
    (r) => r.query === pattern.pattern || r.query === `body:*${pattern.pattern}*`,
  );
}

function handlePatternAction(key: string, pattern: LogPatternDetail) {
  const existing = findRuleForPattern(pattern) as LogAlertRule | undefined;
  if (key === "create-edit") {
    if (existing) {
      const rawOperator = existing.conditions?.[0]?.operator ?? ">";
      editingAlertRule.value = {
        id: existing.id,
        name: existing.name,
        query: existing.query,
        severity: existing.severity as AlertSeverity,
        condition: {
          operator: SYMBOL_TO_WORD[rawOperator] ?? "gt",
          threshold: existing.conditions?.[0]?.value ?? 0,
        },
        duration: existing.conditions?.[0]?.timeWindow
          ? `${Math.floor(existing.conditions[0].timeWindow / 60)}m`
          : "5m",
        description: existing.description,
        enabled: existing.enabled,
        useDefaultChannels: existing.useDefaultChannels !== false,
        channelIds: existing.channelIds ?? [],
        createdAt: existing.createdAt,
        updatedAt: existing.updatedAt,
      } as AlertRule;
    } else {
      editingAlertRule.value = null;
      const levelLabel = pattern.level.toUpperCase();
      const svc = pattern.service ? ` [${pattern.service}]` : "";
      alertInitialName.value = t("telemetry.logs.patterns.patternAlertName", { level: levelLabel, svc });
      alertInitialDescription.value = t("telemetry.logs.patterns.patternAlertDesc", { pattern: `${pattern.pattern.slice(0, 120)}${pattern.pattern.length > 120 ? "..." : ""}` });
      alertInitialQuery.value = pattern.pattern;
    }
    showAlertModal.value = true;
  }
  if (key === "toggle" && existing) {
    logsStore.toggleAlertRule(existing.id, !existing.enabled);
  }
}

async function handleModalSave(payload: {
  name: string;
  query: string;
  condition: AlertCondition;
  severity: AlertSeverity;
  duration: string;
  description?: string;
  useDefaultChannels: boolean;
  channelIds?: string[];
}) {
  const conditions = [
    {
      field: "count",
      operator: payload.condition.operator,
      value: payload.condition.threshold,
      timeWindow: 300,
    },
  ];
  if (editingAlertRule.value) {
    await logsStore.updateAlertRule(editingAlertRule.value.id, {
      name: payload.name,
      description: payload.description,
      query: payload.query,
      severity: payload.severity,
      conditions,
      useDefaultChannels: payload.useDefaultChannels,
      channelIds: payload.channelIds,
    });
  } else {
    await logsStore.createAlertRule({
      name: payload.name,
      description: payload.description,
      query: payload.query,
      severity: payload.severity,
      conditions,
      useDefaultChannels: payload.useDefaultChannels,
      channelIds: payload.channelIds,
    });
  }
  await logsStore.fetchAlertRules();
}

// ── Facets & patterns ────────────────────────────────────────────────────────

const patterns = computed<LogPatternDetail[]>(() =>
  logsStore.logPatterns.map((p, idx) => ({
    id: p.id || String(idx + 1),
    pattern: p.pattern,
    matches: p.count,
    volume: p.histogram || [],
    service: p.service || "",
    level: (p.level || "info") as LogLevel,
    examples: [],
    firstSeen: p.firstSeen || Date.now() - 86400000,
    lastSeen: p.lastSeen || Date.now(),
    trend: "stable" as const,
    trendPercentage: 0,
  })),
);

const patternFacets = computed<PatternFacet[]>(() => {
  const allPatterns = patterns.value;
  const totalMatches = allPatterns.reduce((sum, p) => sum + p.matches, 0) || 1;

  const serviceMap = new Map<string, number>();
  for (const p of allPatterns) {
    if (p.service) serviceMap.set(p.service, (serviceMap.get(p.service) || 0) + p.matches);
  }
  const serviceValues = Array.from(serviceMap.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([value, count]) => ({
      value,
      count,
      percentage: Math.round((count / totalMatches) * 100),
    }));

  const levelMap = new Map<string, number>();
  for (const p of allPatterns) levelMap.set(p.level, (levelMap.get(p.level) || 0) + p.matches);
  const statusValues = Array.from(levelMap.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([value, count]) => ({
      value,
      count,
      percentage: Math.round((count / totalMatches) * 100),
    }));

  return [
    { name: "Service", icon: "application", values: serviceValues },
    { name: "Status", icon: "status-partial-fail", values: statusValues },
  ];
});

const filteredFacets = computed(() => {
  if (!facetSearchQuery.value) return patternFacets.value;
  const query = facetSearchQuery.value.toLowerCase();
  return patternFacets.value
    .map((facet) => ({
      ...facet,
      values: facet.values.filter((v) => String(v.value).toLowerCase().includes(query)),
    }))
    .filter((facet) => facet.name.toLowerCase().includes(query) || facet.values.length > 0);
});

const filteredPatterns = computed(() => {
  let result = patterns.value;
  if (selectedFacets.value.service.length > 0)
    result = result.filter((p) => selectedFacets.value.service.includes(p.service));
  if (selectedFacets.value.status.length > 0)
    result = result.filter((p) => selectedFacets.value.status.includes(p.level));
  return result;
});

function toggleFacet(facetName: string, value: string) {
  const key = facetName.toLowerCase();
  const current = selectedFacets.value[key] || [];
  const index = current.indexOf(value);
  selectedFacets.value[key] =
    index > -1 ? current.filter((v) => v !== value) : [...current, value];
}

function toggleFacetExpanded(facetName: string) {
  const key = facetName.toLowerCase();
  if (expandedFacets.value.has(key)) expandedFacets.value.delete(key);
  else expandedFacets.value.add(key);
}

// ── Stat cards ───────────────────────────────────────────────────────────────

const timeRange = computed(() => appStore.globalTimeRange);

// Use the same store sources as Discover tab so numbers are consistent.
const levelCounts = computed(() => logsStore.distributionByLevel);
const totalLogsCount = computed(
  () => logsStore.stats.totalLogs || logsStore.totalLogs,
);
const servicesCount = computed(
  () => logsStore.stats.serviceCount || logsStore.services.length,
);

// Row 1 Col 1: Trace, Debug, Info  — same values as Discover tab
const levelGroup1Cards = computed<StatPanelConfig[]>(() => [
  createStatPanelWithTimeRange(
    { title: t("telemetry.logs.levels.trace"), value: levelCounts.value.trace, icon: "debug", color: "info", size: "small" },
    timeRange.value,
  ),
  createStatPanelWithTimeRange(
    { title: t("telemetry.logs.levels.debug"), value: levelCounts.value.debug, icon: "code", color: "primary", size: "small" },
    timeRange.value,
  ),
  createStatPanelWithTimeRange(
    { title: t("telemetry.logs.levels.info"), value: levelCounts.value.info, icon: "information", color: "success", size: "small" },
    timeRange.value,
  ),
]);

// Row 1 Col 2: Warn, Error, Fatal  — same values as Discover tab
const levelGroup2Cards = computed<StatPanelConfig[]>(() => [
  createStatPanelWithTimeRange(
    { title: t("telemetry.logs.levels.warn"), value: levelCounts.value.warn, icon: "warning-alt", color: "warning", size: "small" },
    timeRange.value,
  ),
  createStatPanelWithTimeRange(
    { title: t("telemetry.logs.levels.error"), value: levelCounts.value.error, icon: "close-outline", color: "error", size: "small" },
    timeRange.value,
  ),
  createStatPanelWithTimeRange(
    { title: t("telemetry.logs.levels.fatal"), value: levelCounts.value.fatal, icon: "error", color: "purple", size: "small" },
    timeRange.value,
  ),
]);

const summaryStatCards = computed<StatPanelConfig[]>(() => [
  createStatPanelWithTimeRange(
    { title: t("telemetry.logs.discover.statTotalLogs"), value: totalLogsCount.value, icon: STAT_PANEL_ICONS.logs, color: "primary", size: "small" },
    timeRange.value,
  ),
  createStatPanelWithTimeRange(
    { title: t("telemetry.logs.patterns.statPatterns"), value: filteredPatterns.value.length, icon: "data-enrichment", color: "info", size: "small" },
    timeRange.value,
  ),
  createStatPanelWithTimeRange(
    { title: t("telemetry.logs.discover.statServices"), value: servicesCount.value, icon: "application", color: "success", size: "small" },
    timeRange.value,
  ),
]);

// ── Table columns ─────────────────────────────────────────────────────────────

function formatCount(count: number): string {
  return count.toLocaleString();
}

function getLevelStyle(level: LogLevel) {
  return levelColors[level] || levelColors.info;
}

// Volume trending mini-bars — rendered via the shared TfoVolumeBars component so
// the rich TFO tooltip (time header `yyyy-mm-dd hh:mm:ss` + dashed divider +
// `key: value logs` row, on the front layer) replaces the old native <title>.
// The backend histogram is a plain count array, so per-bar epoch-ms timestamps
// are derived by linearly interpolating across the active global time range —
// this lets TfoVolumeBars populate `tooltip.time` without enabling the time
// axis (which would change the compact cell layout).
function renderBarChart(row: LogPatternDetail, color: string) {
  if (!row.volume.length) return h("span", { class: "no-data-text" }, "—");
  const start = timeRange.value.start;
  const end = timeRange.value.end;
  const n = row.volume.length;
  const timestamps = n > 1
    ? row.volume.map((_, i) => start + ((end - start) * i) / (n - 1))
    : [start];
  return h(TfoVolumeBars, {
    data: row.volume,
    color,
    richTooltip: true,
    unitLabel: "logs",
    valueLabel: t(`telemetry.logs.levels.${row.level}`),
    timestamps,
  });
}

const columns = computed<DataTableColumn<LogPatternDetail>[]>(() => {
  const _rules = logsStore.logAlertRules;
  function findRule(pattern: LogPatternDetail) {
    return _rules.find(
      (r) => r.query === pattern.pattern || r.query === `body:*${pattern.pattern}*`,
    );
  }
  return [
    {
      title: t("telemetry.logs.patterns.colMatches"),
      subtitle: t("telemetry.logs.patterns.colMatchesSub"),
      key: "matches",
      width: 130,
      sorter: (a: LogPatternDetail, b: LogPatternDetail) => a.matches - b.matches,
      render: (row: LogPatternDetail) => {
        const style = getLevelStyle(row.level);
        return h("div", { class: "matches-cell" }, [
          h("div", { class: "severity-bar", style: { backgroundColor: style.color } }),
          h("span", { class: "matches-count" }, formatCount(row.matches)),
        ]);
      },
    },
    {
      title: t("telemetry.logs.patterns.colVolume"),
      subtitle: t("telemetry.logs.patterns.colVolumeSub"),
      key: "volume",
      width: 200,
      align: "center",
      render: (row: LogPatternDetail) => renderBarChart(row, getLevelStyle(row.level).color),
    },
    {
      title: t("telemetry.logs.patterns.colService"),
      subtitle: t("telemetry.logs.patterns.colServiceSub"),
      key: "service",
      width: 180,
      align: "center",
      sorter: (a: LogPatternDetail, b: LogPatternDetail) => a.service.localeCompare(b.service),
      render: (row: LogPatternDetail) =>
        h(NTag, { size: "small", bordered: false, type: "info" }, () => row.service),
    },
    {
      title: t("telemetry.logs.patterns.colPattern"),
      subtitle: t("telemetry.logs.patterns.colPatternSub"),
      key: "pattern",
      ellipsis: { tooltip: true },
      sorter: (a: LogPatternDetail, b: LogPatternDetail) => a.pattern.localeCompare(b.pattern),
      render: (row: LogPatternDetail) =>
        h("div", { class: "pattern-cell" }, [
          h(NTag, {
            size: "tiny",
            bordered: false,
            style: {
              backgroundColor: getLevelStyle(row.level).bg,
              color: getLevelStyle(row.level).color,
              fontWeight: "700",
              marginRight: "8px",
              flexShrink: 0,
            },
          }, () => row.level.toUpperCase()),
          h("span", { class: "pattern-text" }, row.pattern),
        ]),
    },
    {
      title: t("telemetry.logs.patterns.colAction"),
      key: "actions",
      width: 100,
      fixed: "right" as const,
      align: "center" as const,
      render: (row: LogPatternDetail) => {
        const existing = findRule(row);
        return h(TfoTableActions, {
          actions: [
            { key: "create-edit", icon: existing ? "edit" : "add", label: existing ? t("telemetry.logs.patterns.editAlert") : t("telemetry.logs.patterns.createAlert") },
            {
              key: "toggle",
              icon: existing?.enabled ? "pause" : "play",
              label: existing?.enabled ? t("telemetry.logs.patterns.disableAlert") : t("telemetry.logs.patterns.enableAlert"),
              disabled: !existing,
            },
          ],
          onAction: (key: string) => handlePatternAction(key, row),
        });
      },
    },
  ];
});

const paginationConfig = {
  pageSize: 20,
  showSizePicker: true,
  pageSizes: [10, 20, 50, 100, 200, 500, 1000, 10000],
  showQuickJumper: true,
  prefix: ({ itemCount }: { itemCount: number | undefined }) =>
    t("telemetry.logs.patterns.totalPatterns", { n: itemCount ?? 0 }),
};

function rowProps(row: LogPatternDetail) {
  return {
    style: {
      cursor: "pointer",
      background:
        selectedPattern.value?.id === row.id ? "rgba(59, 130, 246, 0.08)" : undefined,
      borderLeft:
        selectedPattern.value?.id === row.id
          ? "3px solid var(--n-primary-color)"
          : undefined,
    },
    onClick: () => {
      selectedPattern.value = row;
    },
  };
}

// ── Lifecycle ──────────────────────────────────────────────────────────────────

onMounted(async () => {
  Promise.allSettled([logsStore.fetchAlertRules(), alertsStore.fetchChannels()]);
  if (logsStore.logPatterns.length === 0) {
    loading.value = true;
    const { start, end } = appStore.globalTimeRange;
    await logsStore.fetchAnalytics(start, end);
    loading.value = false;
  }
});

watch(
  () => appStore.globalTimeRange,
  async ({ start, end }) => {
    loading.value = true;
    await logsStore.fetchAnalytics(start, end);
    loading.value = false;
  },
  { deep: true },
);
</script>

<template>
  <div class="patterns-tab">
    <LogsPatternsStats
      :level-group1-cards="levelGroup1Cards"
      :level-group2-cards="levelGroup2Cards"
      :summary-stat-cards="summaryStatCards"
    />

    <div class="patterns-content">
      <TfoFacetSidebar
        :facets="filteredFacets"
        :selected-facets="selectedFacets"
        :collapsed="facetSidebarCollapsed"
        :expanded-facets="expandedFacets"
        :search-query="facetSearchQuery"
        @update:collapsed="facetSidebarCollapsed = $event"
        @update:search-query="facetSearchQuery = $event"
        @toggle-facet="toggleFacet"
        @toggle-expanded="toggleFacetExpanded"
        @clear-all="selectedFacets = { service: [], status: [] }"
      ></TfoFacetSidebar>

      <div class="patterns-main">
        <TfoDataTable
          :title="t('telemetry.logs.patterns.detectedPatterns')"
          icon="data-enrichment"
          :columns="columns"
          :data="filteredPatterns"
          :row-key="(row: any) => row.id"
          :loading="loading"
          :pagination="paginationConfig"
          :scroll-x="800"
          striped
          clickable
          exportable
          export-filename="log-patterns"
          show-count
          :count-label="t('telemetry.logs.patterns.countLabel')"
          empty-icon="data-enrichment"
          :empty-title="t('telemetry.logs.patterns.emptyTitle')"
          :empty-description="t('telemetry.logs.patterns.emptyDescription')"
          :row-props="rowProps"
          class="patterns-table-card"
          searchable
          :search-placeholder="t('telemetry.logs.patterns.searchPlaceholder')"
          :search-columns="['pattern', 'service', 'level']"
        />
      </div>

      <LogsPatternsDetail
        v-if="selectedPattern"
        :pattern="selectedPattern"
        @close="selectedPattern = null"
      />
    </div>

    <AlertRuleFormModal
      v-model:show="showAlertModal"
      :rule="editingAlertRule"
      :initial-name="editingAlertRule ? '' : alertInitialName"
      :initial-description="editingAlertRule ? '' : alertInitialDescription"
      :initial-query="editingAlertRule ? '' : alertInitialQuery"
      @save="handleModalSave"
    />
  </div>
</template>
