<script setup lang="ts">
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import { TfoFilterSection, TfoTableActionMenu, TfoSectionCard, TfoSelect, timeCell } from "@/platform";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import type { EChartsOption } from "echarts";
import { getApiErrorMessage } from "@/utils/api-error";
/**
 * Status Page View
 * TASK-10: Frontend view for Status Page module
 *
 * Features:
 * - Data table listing all status pages
 * - Modal form for create/edit (like MonitorFormModal)
 * - Detail panel for viewing status page info
 */

import { h, ref, computed, onMounted, watch } from "vue";
import { useI18n } from "vue-i18n";
import {
  NButton,
  NTag,
  NButtonGroup,
  NSpace,
  useMessage,
  useDialog,
  type DataTableColumns,
  type SelectOption,
} from "naive-ui";
import TfoInput from "@/platform/components/inputs/TfoInput.vue";
import { useAppStore } from "@/store";
import { statusPageApi } from "@/api/statuspage";

const appStore = useAppStore();
import type {
  StatusPage,
  CreateStatusPageRequest,
  UpdateStatusPageRequest,
} from "@/types/statuspage";
import {
  OVERALL_STATUS,
  getStatusPageUrl,
} from "@/types/statuspage";
import { useStatPanelsFromRegistry } from "@/composables/useStatPanelsFromRegistry";
import { exportToCSV, exportToJSON, getExportFilename } from "@/utils/export";
import { formatDateTime } from "@/utils/format";
import StatusPageFormModal from "./components/StatusPageFormModal.vue";
import StatusPageDetailPanel from "./components/StatusPageDetailPanel.vue";
import StatusPageOverviewSection from "./components/StatusPageOverviewSection.vue";
import { useStatusPageOverview } from "./composables/useStatusPageOverview";
import type { TopListItem } from "@/platform/components/data/TfoTopListCard.vue";

const message = useMessage();
const dialog = useDialog();
const { t } = useI18n();

// ==================== DATA ====================

const statusPages = ref<StatusPage[]>([]);
const loading = ref(false);

// Search & Filters
const searchQuery = ref("");
const filterStatus = ref<string | null>(null);
const filterVisibility = ref<string | null>(null);

// Filter options
const statusOptions = computed<SelectOption[]>(() => [
  { label: t("monitoring.statusPage.allStatus"), value: null as unknown as string },
  { label: t("monitoring.statusPage.operational"), value: "operational" },
  { label: t("monitoring.statusPage.degradedPerformance"), value: "degraded_performance" },
  { label: t("monitoring.statusPage.partialOutage"), value: "partial_outage" },
  { label: t("monitoring.statusPage.majorOutage"), value: "major_outage" },
  { label: t("monitoring.statusPage.maintenance"), value: "maintenance" },
]);

const visibilityOptions = computed<SelectOption[]>(() => [
  { label: t("monitoring.statusPage.allVisibility"), value: null as unknown as string },
  { label: t("monitoring.statusPage.public"), value: "public" },
  { label: t("monitoring.statusPage.private"), value: "private" },
]);

// Modal state
const showFormModal = ref(false);
const editingStatusPage = ref<StatusPage | null>(null);

// Detail panel state
const showDetailPanel = ref(false);
const selectedStatusPage = ref<StatusPage | null>(null);

// ==================== COMPUTED ====================

// Filtered status pages based on search and filters
const filteredStatusPages = computed(() => {
  let result = statusPages.value;

  // Filter by search query
  if (searchQuery.value) {
    const query = searchQuery.value.toLowerCase();
    result = result.filter(
      (page) =>
        page.title.toLowerCase().includes(query) ||
        page.slug.toLowerCase().includes(query) ||
        page.description?.toLowerCase().includes(query)
    );
  }

  // Filter by status
  if (filterStatus.value) {
    result = result.filter((page) => page.overallStatus === filterStatus.value);
  }

  // Filter by visibility
  if (filterVisibility.value) {
    result = result.filter((page) =>
      filterVisibility.value === "public" ? page.isPublic : !page.isPublic
    );
  }

  return result;
});

// ── Distribution graph (BarChart after filter): status pages by overall status ──
const STATUS_PAGE_CATS = [
  { key: "operational", labelKey: "monitoring.statusPage.operational", color: "#22c55e" },
  { key: "degraded_performance", labelKey: "monitoring.statusPage.degradedPerformance", color: "#f59e0b" },
  { key: "partial_outage", labelKey: "monitoring.statusPage.partialOutage", color: "#f97316" },
  { key: "major_outage", labelKey: "monitoring.statusPage.majorOutage", color: "#ef4444" },
  { key: "maintenance", labelKey: "monitoring.statusPage.maintenance", color: "#2080f0" },
];
const statusPageChartOption = computed<EChartsOption>(() => {
  const rows = filteredStatusPages.value;
  return {
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, confine: true },
    xAxis: {
      type: "category",
      data: STATUS_PAGE_CATS.map((s) => t(s.labelKey)),
      axisLabel: { fontSize: 10, interval: 0, rotate: 20 },
    },
    yAxis: { type: "value", minInterval: 1 },
    series: [
      {
        name: t("monitoring.statusPage.chart.series"),
        type: "bar",
        data: STATUS_PAGE_CATS.map((s) => ({
          value: rows.filter((p) => p.overallStatus === s.key).length,
          itemStyle: { color: s.color },
        })),
      },
    ],
  };
});

const stats = computed(() => {
  const total = statusPages.value.length;
  const publicPages = statusPages.value.filter((p) => p.isPublic).length;
  const privatePages = statusPages.value.filter((p) => !p.isPublic).length;
  
  // Calculate from actual API data
  const activeIncidents = statusPages.value.reduce(
    (sum, p) => sum + (p.activeIncidents || 0),
    0
  );
  const totalMonitors = statusPages.value.reduce(
    (sum, p) => sum + p.monitors.length,
    0
  );
  
  // Count by status from API data
  const operational = statusPages.value.filter((p) => p.overallStatus === "operational").length;
  const degraded = statusPages.value.filter((p) => p.overallStatus === "degraded_performance").length;
  const outage = statusPages.value.filter((p) =>
    p.overallStatus === "partial_outage" || p.overallStatus === "major_outage"
  ).length;

  return { total, publicPages, privatePages, activeIncidents, totalMonitors, operational, degraded, outage };
});

// Row 1: Overview stats (STP20001-STP20004)
const statCardsRow1 = useStatPanelsFromRegistry(
  ['STP20001', 'STP20002', 'STP20003', 'STP20004'],
  {
    STP20001: computed(() => stats.value.total),
    STP20002: computed(() => stats.value.operational),
    STP20003: computed(() => stats.value.degraded),
    STP20004: computed(() => stats.value.outage),
  },
  undefined,
  { sizeOverride: "default" },
);

// Row 2: Detail stats (STP20005-STP20008)
const statCardsRow2 = useStatPanelsFromRegistry(
  ['STP20005', 'STP20006', 'STP20007', 'STP20008'],
  {
    STP20005: computed(() => stats.value.publicPages),
    STP20006: computed(() => stats.value.privatePages),
    STP20007: computed(() => stats.value.activeIncidents),
    STP20008: computed(() => stats.value.totalMonitors),
  },
  undefined,
  { sizeOverride: "default" },
);

// ==================== OVERVIEW (banner + donut + incident leaders) ====================

const {
  healthSegments,
  incidentLeaders,
  banner,
  hasIncidents,
} = useStatusPageOverview({ statusPages });

function handleSelectPage(item: TopListItem) {
  const match = statusPages.value.find((p) => p.title === item.label);
  if (match) {
    selectedStatusPage.value = match;
    showDetailPanel.value = true;
  }
}

// ==================== TABLE COLUMNS ====================

const columns = computed<DataTableColumns<StatusPage>>(() => [
  {
    title: t("monitoring.statusPage.colTitle"),
    subtitle: t("monitoring.statusPage.colTitleSub"),
    key: "title",
    minWidth: 320,
    sorter: "default",
    render(row) {
      const visibilityConfig = row.isPublic
        ? { bg: '#22c55e', color: '#ffffff', label: t("monitoring.statusPage.publicUpper") }
        : { bg: 'rgba(100, 116, 139, 0.7)', color: '#ffffff', label: t("monitoring.statusPage.privateUpper") };
      return h("div", { style: { display: "flex", flexDirection: "column", gap: "4px" } }, [
        h("div", { style: { display: "flex", alignItems: "center", gap: "8px" } }, [
          h("span", { style: { fontWeight: 600, fontSize: "15px" } }, row.title),
          h('span', {
            style: {
              display: 'inline-flex',
              alignItems: 'center',
              padding: '4px 12px',
              borderRadius: '4px',
              fontSize: '0.75rem',
              fontWeight: '600',
              backgroundColor: visibilityConfig.bg,
              color: visibilityConfig.color,
            },
          }, visibilityConfig.label),
        ]),
        h("div", { style: { fontSize: "12px", opacity: 0.6, fontWeight: 400, fontFamily: "'SF Mono', Monaco, monospace" } }, `/status/${row.slug}`),
      ]);
    },
  },
  {
    title: t("monitoring.statusPage.colStatus"),
    subtitle: t("monitoring.statusPage.colStatusSub"),
    key: "overallStatus",
    width: 220,
    sorter: (a, b) => a.overallStatus.localeCompare(b.overallStatus),
    render(row) {
      const status = OVERALL_STATUS[row.overallStatus] || OVERALL_STATUS.unknown;
      const statusColors: Record<string, { bg: string; color: string }> = {
        operational: { bg: '#22c55e', color: '#ffffff' },
        degraded_performance: { bg: '#f59e0b', color: '#ffffff' },
        partial_outage: { bg: '#ea580c', color: '#ffffff' },
        major_outage: { bg: '#ef4444', color: '#ffffff' },
        maintenance: { bg: '#3b82f6', color: '#ffffff' },
      };
      const config = statusColors[row.overallStatus] || { bg: '#666666', color: '#ffffff' };
      return h('span', {
        style: {
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          padding: '4px 12px',
          borderRadius: '4px',
          fontSize: '0.75rem',
          fontWeight: '600',
          backgroundColor: config.bg,
          color: config.color,
          textTransform: 'uppercase',
          whiteSpace: 'nowrap',
        },
      }, [
        h(TfoIcon, { icon: status.icon, style: { fontSize: '14px', flexShrink: '0' } }),
        status.label,
      ]);
    },
  },
  {
    title: t("monitoring.statusPage.colMonitors"),
    subtitle: t("monitoring.statusPage.colMonitorsSub"),
    key: "monitors",
    width: 120,
    align: "center",
    sorter: (a, b) => a.monitors.length - b.monitors.length,
    render(row) {
      return h('span', {
        style: {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '4px 12px',
          borderRadius: '4px',
          fontSize: '0.75rem',
          fontWeight: '600',
          backgroundColor: 'rgba(139, 92, 246, 0.9)',
          color: '#ffffff',
          minWidth: '32px',
        },
      }, row.monitors.length);
    },
  },
  {
    title: t("monitoring.statusPage.colActiveIncidents"),
    subtitle: t("monitoring.statusPage.colActiveIncidentsSub"),
    key: "activeIncidents",
    width: 160,
    align: "center",
    sorter: (a, b) => (a.activeIncidents || 0) - (b.activeIncidents || 0),
    render(row) {
      const count = row.activeIncidents || 0;
      if (count === 0) {
        return h('span', {
          style: {
            display: 'inline-flex',
            alignItems: 'center',
            padding: '4px 12px',
            borderRadius: '4px',
            fontSize: '0.75rem',
            fontWeight: '600',
            backgroundColor: 'rgba(100, 116, 139, 0.3)',
            color: 'var(--n-text-color-3)',
            textTransform: 'uppercase',
          },
        }, t("monitoring.statusPage.noneUpper"));
      }
      return h('span', {
        style: {
          display: 'inline-flex',
          alignItems: 'center',
          padding: '4px 12px',
          borderRadius: '4px',
          fontSize: '0.75rem',
          fontWeight: '600',
          backgroundColor: '#ef4444',
          color: '#ffffff',
          textTransform: 'uppercase',
        },
      }, t("monitoring.statusPage.countActiveUpper", { n: count }));
    },
  },
  {
    title: t("monitoring.statusPage.colUpdatedAt"),
    subtitle: t("monitoring.statusPage.colUpdatedAtSub"),
    key: "updatedAt",
    width: 180,
    sorter: (a, b) =>
      new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime(),
    render(row) {
      return timeCell(row.updatedAt);
    },
  },
  {
    title: t("monitoring.statusPage.colAction"),
    subtitle: t("monitoring.statusPage.colActionSub"),
    key: "actions",
    width: 100,
    align: "center",
    render(row) {
      return h(TfoTableActionMenu, {
        actions: [
          { key: "edit", label: t("monitoring.statusPage.edit"), icon: "carbon:edit" },
          { key: "viewPublic", label: t("monitoring.statusPage.publicPage"), icon: "carbon:launch" },
          { key: "view", label: t("monitoring.statusPage.details"), icon: "carbon:magnify" },
          { key: "duplicate", label: t("monitoring.statusPage.duplicate"), icon: "carbon:copy" },
          { type: "divider" },
          { key: "delete", label: t("monitoring.statusPage.delete"), icon: "carbon:trash-can", danger: true },
        ],
        onAction: (key: string) => handleRowAction(key, row),
      });
    },
  },
]);

// ==================== FETCH ====================

async function fetchStatusPages() {
  loading.value = true;
  try {
    const result = await statusPageApi.listStatusPages({ pageSize: 100 });
    statusPages.value = result.data;
  } catch (error) {
    message.error(t("monitoring.statusPage.fetchFailed"));
    console.error(error);
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  fetchStatusPages();
});

watch(() => appStore.globalTimeRange, () => { fetchStatusPages(); }, { deep: true });

// ==================== ACTIONS ====================

function openFormModal(page?: StatusPage) {
  editingStatusPage.value = page || null;
  showFormModal.value = true;
}

function closeFormModal() {
  showFormModal.value = false;
  editingStatusPage.value = null;
}

async function handleFormSave(data: CreateStatusPageRequest | UpdateStatusPageRequest) {
  try {
    if (editingStatusPage.value) {
      await statusPageApi.updateStatusPage(editingStatusPage.value.id, data as UpdateStatusPageRequest);
      message.success(t("monitoring.statusPage.updateSuccess"));
    } else {
      await statusPageApi.createStatusPage(data as CreateStatusPageRequest);
      message.success(t("monitoring.statusPage.createSuccess"));
    }
    closeFormModal();
    fetchStatusPages();
  } catch (error: any) {
    if (error?.response?.status === 409) {
      message.error(getApiErrorMessage(error, t("monitoring.statusPage.slugExists")));
    } else {
      message.error(getApiErrorMessage(error, t("monitoring.statusPage.saveFailed")));
    }
    console.error(error);
  }
}

function handleRowAction(key: string, row: StatusPage) {
  if (key === "edit") {
    openFormModal(row);
  } else if (key === "viewPublic") {
    window.open(getStatusPageUrl(row), "_blank");
  } else if (key === "view") {
    selectedStatusPage.value = row;
    showDetailPanel.value = true;
  } else if (key === "delete") {
    dialog.warning({
      title: t("monitoring.statusPage.deleteTitle"),
      content: t("monitoring.statusPage.deleteContent", { title: row.title }),
      positiveText: t("monitoring.statusPage.delete"),
      negativeText: t("common.cancel"),
      onPositiveClick: async () => {
        try {
          await statusPageApi.deleteStatusPage(row.id);
          message.success(t("monitoring.statusPage.deleteSuccess"));
          fetchStatusPages();
        } catch (error) {
          message.error(t("monitoring.statusPage.deleteFailed"));
        }
      },
    });
  } else if (key === "duplicate") {
    duplicateStatusPage(row);
  }
}

async function duplicateStatusPage(page: StatusPage) {
  try {
    await statusPageApi.createStatusPage({
      title: t("monitoring.statusPage.copyTitle", { title: page.title }),
      slug: `${page.slug}-copy`,
      description: page.description,
      isPublic: false,
      branding: { ...page.branding },
      display: { ...page.display },
    });
    message.success(t("monitoring.statusPage.duplicateSuccess"));
    fetchStatusPages();
  } catch (error: any) {
    if (error?.response?.status === 409) {
      message.error(getApiErrorMessage(error, t("monitoring.statusPage.slugExistsRetry")));
    } else {
      message.error(getApiErrorMessage(error, t("monitoring.statusPage.duplicateFailed")));
    }
    console.error(error);
  }
}

// Export functionality
function handleExportCSV() {
  const filename = getExportFilename("status-pages");
  exportToCSV(filteredStatusPages.value as unknown as Record<string, unknown>[], filename);
}

function handleExportJSON() {
  const filename = getExportFilename("status-pages");
  exportToJSON(filteredStatusPages.value, filename);
}

function handleRowClick(row: StatusPage) {
  selectedStatusPage.value = row;
  showDetailPanel.value = true;
}

function handleResetFilters() {
  searchQuery.value = "";
  filterStatus.value = null;
  filterVisibility.value = null;
}
</script>

<template>
  <div class="status-page-view">
    <!-- Page Header -->
    <TfoPageHeader
      :title="t('monitoring.statusPage.title')"
      icon="warning-alt"
      :subtitle="t('monitoring.statusPage.subtitle')"
    >
      <template #actions>
        <NButton
          type="primary"
          @click="openFormModal()"
        >
          <template #icon>
            <TfoIcon icon="carbon:add" />
          </template>
          {{ t('monitoring.statusPage.createStatusPage') }}
        </NButton>
      </template>
    </TfoPageHeader>

    <!-- Statistics Cards -->
    <div class="stat-cards-container">
      <div class="grid grid--stats">
        <TfoStatCard
          v-for="(config, index) in statCardsRow1"
          :key="`stat-1-${index}`"
          v-bind="config"
        />
      </div>
      <div
        class="grid grid--stats"
        style="margin-top: 16px"
      >
        <TfoStatCard
          v-for="(config, index) in statCardsRow2"
          :key="`stat-2-${index}`"
          v-bind="config"
        />
      </div>
    </div>

    <!-- Filters Section -->
    <TfoFilterSection
      :title="t('monitoring.statusPage.filters')"
      icon="filter"
      collapsible
    >
      <template #actions>
        <NButton
          type="primary"
          size="small"
          @click="fetchStatusPages"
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
          @click="fetchStatusPages"
        >
          <template #icon>
            <TfoIcon icon="carbon:renew" />
          </template>
          {{ t('common.refresh') }}
        </NButton>
      </template>

      <div class="filter-row">
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:search" />
            {{ t('monitoring.statusPage.searchPlaceholder') }}
          </label>
          <TfoInput
            v-model="searchQuery"
            :placeholder="t('monitoring.statusPage.searchPlaceholder')"
            icon="carbon:search"
            class="filter-select"
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:status-change" />
            {{ t('monitoring.statusPage.status') }}
          </label>
          <TfoSelect
            v-model:value="filterStatus"
            :options="statusOptions"
            :placeholder="t('monitoring.statusPage.status')"
            size="small"
            class="filter-select"
            clearable
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:view" />
            {{ t('monitoring.statusPage.visibility') }}
          </label>
          <TfoSelect
            v-model:value="filterVisibility"
            :options="visibilityOptions"
            :placeholder="t('monitoring.statusPage.visibility')"
            size="small"
            class="filter-select"
            clearable
          />
        </div>
      </div>
    </TfoFilterSection>

    <!-- Distribution graph (BarChart) — AFTER filter, BEFORE overview/table -->
    <TfoSectionCard
      :title="t('monitoring.statusPage.chart.title')"
      icon="carbon:chart-bar"
    >
      <TfoChartPanel
        widget-id="STP10050"
        signal="events"
        icon="chart-bar"
        unit="pages"
        chart-type="bar"
        :title="t('monitoring.statusPage.chart.title')"
        :subtitle="t('monitoring.statusPage.chart.subtitle')"
        :description="t('monitoring.statusPage.chart.subtitle')"
        :option="statusPageChartOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
    </TfoSectionCard>

    <!-- Overview: severity banner + status donut + incident leaders -->
    <StatusPageOverviewSection
      :banner="banner"
      :has-incidents="hasIncidents"
      :health-segments="healthSegments"
      :incident-leaders="incidentLeaders"
      :loading="loading"
      @select-page="handleSelectPage"
    />

    <!-- Data Table Section — standard TfoDataTable built-in toolbar -->
    <!-- datatableId: STP30001 -->
    <TfoDataTable
      :title="t('monitoring.statusPage.title')"
      icon="warning-alt"
      :columns="columns"
      :data="filteredStatusPages"
      :loading="loading"
      :row-key="(row: StatusPage) => row.id"
      show-count
      :count-label="t('monitoring.statusPage.pagesCountLabel')"
      exportable
      export-filename="status-pages"
      :scroll-x="1100"
      size="small"
      clickable
      @row-click="handleRowClick"
    />

    <!-- Form Modal -->
    <StatusPageFormModal
      v-model:show="showFormModal"
      :status-page="editingStatusPage"
      @save="handleFormSave"
    />

    <!-- Detail Panel -->
    <StatusPageDetailPanel
      v-model:show="showDetailPanel"
      :status-page="selectedStatusPage"
      @edit="(page) => openFormModal(page)"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/status-page/index.scss"></style>