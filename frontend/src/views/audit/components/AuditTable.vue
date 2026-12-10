<script setup lang="ts">
import { h, ref, computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { formatCompactNumber } from "@/utils/format";
import {
  NTag,
  NInput,
  NDatePicker,
  NSpin,
  NTooltip,
  NText,
  NButton,
} from "naive-ui";
import type { SelectOption, DataTableColumns } from "naive-ui";
import {
  TfoSelect,
  TfoIcon,
  TfoBadge,
  TfoDataTable,
  TfoFilterSection,
  timeCell,
  createActionColumn,
} from "@/platform";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import { useStatPanelsFromRegistry } from "@/composables/useStatPanelsFromRegistry";
import { useAuditStats, useAuditLogs } from "@/composables";
import type { AuditStatsActiveFilters } from "@/composables/useAuditStats";
import type { AuditLogFilters } from "@/composables/useAuditLogs";
import AuditCharts from "./AuditCharts.vue";
import type { AuditLog, AuditEventType, AuditResult } from "@/types/audit";
import {
  AUDIT_EVENT_TYPES,
  AUDIT_RESULTS,
  getActionLabel,
  formatAuditUserName,
} from "@/types/audit";

const { t } = useI18n();

const emit = defineEmits<{
  "show-detail": [log: AuditLog];
}>();

// ==================== FILTERS ====================

const searchQuery = ref("");
const selectedEventType = ref<AuditEventType | null>(null);
const selectedResult = ref<AuditResult | null>(null);
const dateRange = ref<[number, number] | null>(null);

const statsFilters = computed<AuditStatsActiveFilters>(() => ({
  eventType: selectedEventType.value || undefined,
  result: selectedResult.value || undefined,
  userEmail: searchQuery.value || undefined,
  from: dateRange.value ? new Date(dateRange.value[0]).toISOString() : undefined,
  to: dateRange.value ? new Date(dateRange.value[1]).toISOString() : undefined,
}));

// ==================== STATS ====================

const { stats: auditStatsData, loading: statsLoading, refresh: refreshStats } = useAuditStats(
  { syncGlobalTimeRange: false },
  statsFilters,
);

// ==================== DATATABLE ====================

const {
  data: auditLogsRaw,
  loading: tableLoading,
  total,
  page,
  pageSize,
  setFilters,
  refresh: refreshTable,
  setPage,
  setPageSize,
} = useAuditLogs({ defaultPageSize: 20, fetchOnMount: true });

const totalEvents = computed(() => total.value || 0);
const successEvents = computed(() => auditStatsData.value?.byResult.SUCCESS || 0);
const failureEvents = computed(() => auditStatsData.value?.byResult.FAILURE || 0);
const highRiskEvents = computed(() => auditStatsData.value?.byResult.DENIED || 0);

const statCards = useStatPanelsFromRegistry(
  ["AUD20001", "AUD20002", "AUD20003", "AUD20004"],
  {
    AUD20001: totalEvents,
    AUD20002: successEvents,
    AUD20003: failureEvents,
    AUD20004: highRiskEvents,
  },
);

const auditLogs = computed(() => auditLogsRaw.value as AuditLog[]);

// ==================== FILTER OPTIONS ====================

const eventTypeOptions = computed(() => [
  { label: t("audit.table.filters.allEventTypes"), value: null },
  ...Object.entries(AUDIT_EVENT_TYPES).map(([key, val]) => ({
    label: val.label,
    value: key,
  })),
] as SelectOption[]);

const resultOptions = computed(() => [
  { label: t("audit.table.filters.allResults"), value: null },
  ...Object.entries(AUDIT_RESULTS).map(([key, val]) => ({
    label: val.label,
    value: key,
  })),
] as SelectOption[]);

watch([selectedEventType, selectedResult, dateRange], () => {
  setFilters({
    eventType: selectedEventType.value || undefined,
    result: selectedResult.value || undefined,
    from: dateRange.value ? new Date(dateRange.value[0]).toISOString() : undefined,
    to: dateRange.value ? new Date(dateRange.value[1]).toISOString() : undefined,
  } as Partial<AuditLogFilters>);
  refreshStats();
});

let searchTimeout: ReturnType<typeof setTimeout> | null = null;
watch(searchQuery, (query) => {
  if (searchTimeout) clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => {
    setFilters({ userEmail: query || undefined } as Partial<AuditLogFilters>);
    refreshStats();
  }, 300);
});

function handleApplyFilters() {
  setFilters({
    eventType: selectedEventType.value || undefined,
    result: selectedResult.value || undefined,
    userEmail: searchQuery.value || undefined,
    from: dateRange.value ? new Date(dateRange.value[0]).toISOString() : undefined,
    to: dateRange.value ? new Date(dateRange.value[1]).toISOString() : undefined,
  } as Partial<AuditLogFilters>);
  refreshStats();
}

function handleRefresh() {
  refreshTable();
  refreshStats();
}

const isFiltered = computed(() =>
  !!(selectedEventType.value || selectedResult.value || dateRange.value || searchQuery.value)
);

const dateShortcuts = computed(() => ({
  [t("audit.table.shortcuts.last24h")]: () => [Date.now() - 24 * 60 * 60 * 1000, Date.now()] as [number, number],
  [t("audit.table.shortcuts.last7Days")]: () => [Date.now() - 7 * 24 * 60 * 60 * 1000, Date.now()] as [number, number],
  [t("audit.table.shortcuts.last30Days")]: () => [Date.now() - 30 * 24 * 60 * 60 * 1000, Date.now()] as [number, number],
}));

// ==================== COLUMNS ====================

function getEventTypeTagType(eventType: AuditEventType): "info" | "warning" | "success" | "default" {
  const colorMap: Record<string, "info" | "warning" | "success" | "default"> = {
    info: "info",
    warning: "warning",
    success: "success",
    default: "default",
  };
  return colorMap[AUDIT_EVENT_TYPES[eventType]?.color] || "default";
}

function getResultTagType(result: AuditResult): "success" | "error" | "warning" {
  const colorMap: Record<string, "success" | "error" | "warning"> = {
    success: "success",
    error: "error",
    warning: "warning",
  };
  return colorMap[AUDIT_RESULTS[result]?.color] || "warning";
}

// Real sum of column widths → adaptive x-scroll (only scrolls when narrower).
// 150 + 200 + 140 + 200 + 130 + 100 + 150 + 90 + 100 (action) = 1260
const tableScrollX = 1260;

const columns = computed<DataTableColumns<AuditLog>>(() => [
  {
    title: t("audit.table.columns.timestamp"),
    subtitle: t("audit.table.columns.sub.timestamp"),
    key: "timestamp",
    width: 150,
    sorter: "default",
    render(row: AuditLog) {
      return timeCell(row.timestamp);
    },
  },
  {
    title: t("audit.table.columns.user"),
    subtitle: t("audit.table.columns.sub.user"),
    key: "userEmail",
    width: 200,
    ellipsis: { tooltip: true },
    render(row: AuditLog) {
      return h(NTooltip, { trigger: "hover" }, {
        trigger: () => h(NText, null, { default: () => formatAuditUserName(row) }),
        default: () => row.userEmail,
      });
    },
  },
  {
    title: t("audit.table.columns.eventType"),
    subtitle: t("audit.table.columns.sub.eventType"),
    key: "eventType",
    width: 140,
    align: "center",
    render(row: AuditLog) {
      return h(NTag, { type: getEventTypeTagType(row.eventType), size: "small", round: true }, {
        default: () => AUDIT_EVENT_TYPES[row.eventType]?.label || row.eventType,
      });
    },
  },
  {
    title: t("audit.table.columns.action"),
    subtitle: t("audit.table.columns.sub.action"),
    key: "action",
    width: 200,
    render(row: AuditLog) {
      const label = getActionLabel(row.action);
      return h(NTooltip, { trigger: "hover" }, {
        trigger: () => h("div", { style: "overflow:hidden;text-overflow:ellipsis;white-space:nowrap" },
          [h(NText, { code: true }, { default: () => label })]),
        default: () => label,
      });
    },
  },
  {
    title: t("audit.table.columns.resource"),
    subtitle: t("audit.table.columns.sub.resource"),
    key: "resource",
    width: 130,
    render(row: AuditLog) {
      const val = row.resource || "-";
      return h(NTooltip, { trigger: "hover" }, {
        trigger: () => h("div", { style: "overflow:hidden;text-overflow:ellipsis;white-space:nowrap" }, val),
        default: () => val,
      });
    },
  },
  {
    title: t("audit.table.columns.result"),
    subtitle: t("audit.table.columns.sub.result"),
    key: "result",
    width: 100,
    render(row: AuditLog) {
      return h(NTag, { type: getResultTagType(row.result), size: "small" }, {
        default: () => AUDIT_RESULTS[row.result]?.label || row.result,
      });
    },
  },
  {
    title: t("audit.table.columns.ipAddress"),
    subtitle: t("audit.table.columns.sub.ipAddress"),
    key: "ipAddress",
    width: 150,
    render(row: AuditLog) {
      const ip = row.ipAddress || "-";
      return h(NTooltip, { trigger: "hover" }, {
        trigger: () => h("div", { style: "overflow:hidden;text-overflow:ellipsis;white-space:nowrap" },
          [h(NText, { code: true }, { default: () => ip })]),
        default: () => ip,
      });
    },
  },
  {
    title: t("audit.table.columns.duration"),
    subtitle: t("audit.table.columns.sub.duration"),
    key: "durationMs",
    width: 90,
    align: "right",
    render(row: AuditLog) {
      if (row.durationMs === undefined) return "-";
      return h(NText, null, { default: () => `${row.durationMs}ms` });
    },
  },
  // Standard right-pinned action column — fixed: "right" + align: "center" are
  // enforced by createActionColumn. ≤2 actions → inline icon buttons.
  createActionColumn<AuditLog>(
    [{ key: "view", icon: "magnify", label: t("audit.table.actions.viewDetail") }],
    (_key, row) => emit("show-detail", row),
    { title: t("audit.table.columns.actions") },
  ),
]);

// ==================== PAGINATION (remote) ====================

function onUpdatePage(p: number) {
  setPage(p);
}
function onUpdatePageSize(size: number) {
  setPageSize(size);
}

// ==================== EXPOSE REFRESH ====================

defineExpose({ refreshStats, refreshTable });
</script>

<template>
  <div class="audit-table-feature">
    <!-- Statistics Cards (stat panel row — FIRST) -->
    <NSpin :show="statsLoading">
      <div class="stats-grid">
        <TfoStatCard
          v-for="(config, index) in statCards"
          :key="`stat-${index}`"
          :label="config.title"
          :value="String(config.value)"
          :icon="config.icon"
          :accent="config.accent ?? 'default'"
          :value-color="config.valueColor"
        />
      </div>
    </NSpin>

    <!-- Filters (AFTER the stat panel row) -->
    <TfoFilterSection
      :title="t('audit.table.filters.title')"
      icon="filter"
      collapsible
    >
      <template #actions>
        <TfoBadge :variant="total > 0 ? 'success' : 'error'">
          <span class="badge-number">{{ formatCompactNumber(total) }}</span>
          {{ t('audit.table.countLabel') }}
        </TfoBadge>
        <div class="filter-buttons">
          <NButton
            type="primary"
            size="small"
            @click="handleApplyFilters"
          >
            <template #icon>
              <TfoIcon icon="carbon:checkmark" />
            </template>
            {{ t('common.apply') }}
          </NButton>
          <NButton
            ghost
            size="small"
            class="filter-btn-ghost"
            @click="handleRefresh"
          >
            <template #icon>
              <TfoIcon icon="carbon:restart" />
            </template>
            {{ t('common.refresh') }}
          </NButton>
        </div>
      </template>

      <div class="filter-row">
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:search" />
            {{ t('audit.table.filters.email') }}
          </label>
          <NInput
            v-model:value="searchQuery"
            :placeholder="t('audit.table.searchByEmail')"
            clearable
            size="small"
            class="filter-select"
          >
            <template #prefix>
              <TfoIcon icon="carbon:search" />
            </template>
          </NInput>
        </div>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:events" />
            {{ t('audit.table.columns.eventType') }}
          </label>
          <TfoSelect
            v-model:value="selectedEventType"
            :options="eventTypeOptions"
            :placeholder="t('audit.table.filters.allEventTypes')"
            clearable
            size="small"
            class="filter-select"
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:status-change" />
            {{ t('audit.table.columns.result') }}
          </label>
          <TfoSelect
            v-model:value="selectedResult"
            :options="resultOptions"
            :placeholder="t('audit.table.filters.allResults')"
            clearable
            size="small"
            class="filter-select"
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:calendar" />
            {{ t('audit.table.filters.dateRange') }}
          </label>
          <NDatePicker
            v-model:value="dateRange"
            type="daterange"
            clearable
            size="small"
            class="filter-select"
            :shortcuts="dateShortcuts"
          />
        </div>
      </div>
    </TfoFilterSection>

    <!-- Analytics Charts (after filters, before datatable) -->
    <AuditCharts
      :event-type="selectedEventType"
      :result="selectedResult"
      :user-email="searchQuery"
    />

    <!-- Data Table -->
    <TfoDataTable
      :title="t('audit.table.title')"
      icon="carbon:document-security"
      :columns="columns"
      :data="auditLogs"
      :loading="tableLoading"
      :row-key="(row: AuditLog) => row.id"
      :scroll-x="tableScrollX"
      remote
      :item-count="total"
      :page="page"
      :page-size="pageSize"
      searchable
      :search-placeholder="t('audit.table.searchByEmail')"
      exportable
      export-filename="audit-logs"
      show-count
      :count-label="t('audit.table.countLabel')"
      size="small"
      @update:page="onUpdatePage"
      @update:page-size="onUpdatePageSize"
    >
      <template #actions>
        <NTag
          v-if="!isFiltered && successEvents > 0"
          :bordered="false"
          size="small"
          type="success"
        >
          <template #icon>
            <TfoIcon
              icon="carbon:checkmark-filled"
              style="font-size:11px"
            />
          </template>
          {{ formatCompactNumber(successEvents) }}
        </NTag>
        <NTag
          v-if="!isFiltered && failureEvents > 0"
          :bordered="false"
          size="small"
          type="error"
        >
          <template #icon>
            <TfoIcon
              icon="carbon:error-filled"
              style="font-size:11px"
            />
          </template>
          {{ formatCompactNumber(failureEvents) }}
        </NTag>
      </template>
    </TfoDataTable>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/audit/components/AuditTable.scss"></style>
