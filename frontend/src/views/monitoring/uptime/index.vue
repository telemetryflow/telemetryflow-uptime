<script setup lang="ts">
/**
 * Uptime Monitoring View
 * TASK-09: Frontend view for Uptime module
 *
 * Features:
 * - List all monitors with status indicators
 * - Create/Edit monitors with vertical tabs form
 * - View monitor details in right panel
 * - View check history and statistics
 * - Pause/Resume monitors
 *
 * NOTE: Script-side logic is decomposed into composables under ./composables/:
 *  - useUptimeFilters    : filter refs + dropdown options
 *  - useUptimeMonitors   : list fetching, polling, grouping, CRUD, selection
 *  - useUptimeStats      : summary KPIs + SSL summary + stat card configs
 *  - useUptimeColumns    : DataTable column render functions
 */

import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import { TfoFilterSection, TfoSectionCard, TfoSelect } from "@/platform";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import {
  NButton,
  NButtonGroup,
  NTag,
} from "naive-ui";
import TfoInput from "@/platform/components/inputs/TfoInput.vue";
import { useAlertsStore } from "@/store";
import { useI18n } from "vue-i18n";

import MonitorFormModal from "./components/MonitorFormModal.vue";
import MonitorDetailPanel from "./components/MonitorDetailPanel.vue";
import UptimeGraphs from "./components/UptimeGraphs.vue";
import UptimeOverviewSection from "./components/UptimeOverviewSection.vue";

import { useUptimeFilters } from "./composables/useUptimeFilters";
import { useUptimeMonitors } from "./composables/useUptimeMonitors";
import { useUptimeStats } from "./composables/useUptimeStats";
import { useUptimeColumns } from "./composables/useUptimeColumns";
import { useUptimeOverview } from "./composables/useUptimeOverview";
import type { TopListItem } from "@/platform/components/data/TfoTopListCard.vue";

const alertsStore = useAlertsStore();
const { t } = useI18n();

// ==================== FILTERS ====================

const {
  searchQuery,
  filterStatus,
  filterType,
  statusOptions,
  typeOptions,
} = useUptimeFilters();

// ==================== MONITORS (data, grouping, polling, CRUD, selection) ====================

const {
  monitors,
  loading,
  total,
  dataVersion,
  groupingMode,
  groupingModeOptions,
  groupedMonitors,
  monitorStatusPageMap,
  fetchMonitors,
  handleSearch,
  handleResetFilters,
  paginationConfig,
  registerRefreshCallback,
  selectedMonitor,
  showDetailDrawer,
  selectMonitor,
  closeDetailPanel,
  showFormModal,
  editingMonitor,
  openCreateModal,
  openEditModal,
  handleFormSave,
  handlePause,
  handleResume,
  handleDelete,
  handleViewLogs,
  handleExportCSV,
  handleExportJSON,
} = useUptimeMonitors({
  searchQuery,
  filterStatus,
  filterType,
});

// ==================== STATS + SSL ====================

const {
  stats,
  sslDaysMap,
  fetchSSLSummary,
  statCardsRow1,
  statCardsRow2,
  statCardsRow3,
} = useUptimeStats({
  monitors,
  total,
  groupingMode,
});

// Hook the SSL summary fetch into the polling tick.
registerRefreshCallback(fetchSSLSummary);

// ==================== OVERVIEW (banner + donut + slowest top-list) ====================

const {
  healthSegments,
  slowestMonitors,
  banner,
  hasIssues,
} = useUptimeOverview({ monitors, stats });

function handleSelectSlow(item: TopListItem) {
  const match = monitors.value.find((m) => m.name === item.label && m.url === item.sublabel);
  if (match) selectMonitor(match);
}

// ==================== TABLE COLUMNS ====================

const { columns } = useUptimeColumns({
  sslDaysMap,
  monitorStatusPageMap,
  actions: {
    select: selectMonitor,
    edit: openEditModal,
    pause: handlePause,
    resume: handleResume,
    delete: handleDelete,
  },
});
</script>

<template>
  <div class="uptime-page">
    <div class="uptime-view">
      <!-- Header -->
      <TfoPageHeader
        :title="t('monitoring.uptime.title')"
        icon="meter"
        :subtitle="t('monitoring.uptime.subtitle')"
      >
        <template #actions>
          <NButton
            type="primary"
            @click="openCreateModal"
          >
            <template #icon>
              <TfoIcon icon="carbon:add" />
            </template>
            {{ t('monitoring.uptime.actions.addMonitor') }}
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
        <div
          class="grid grid--stats"
          style="margin-top: 16px"
        >
          <TfoStatCard
            v-for="(config, index) in statCardsRow3"
            :key="`stat-3-${index}`"
            v-bind="config"
          />
        </div>
      </div>

      <!-- Filters Section -->
      <TfoFilterSection
        :title="t('monitoring.uptime.filtersTitle')"
        icon="filter"
        collapsible
      >
        <template #actions>
          <div class="filter-buttons">
            <NButton type="primary" size="small" @click="handleSearch">
              <template #icon><TfoIcon icon="carbon:checkmark" /></template>
              {{ t('common.apply') }}
            </NButton>
            <NButton ghost size="small" class="filter-btn-ghost" @click="fetchMonitors">
              <template #icon><TfoIcon icon="carbon:renew" /></template>
              {{ t('common.refresh') }}
            </NButton>
          </div>
        </template>

        <div class="filter-row">
          <div class="filter-item">
            <label class="filter-label">
              <TfoIcon icon="carbon:search" />
              {{ t('monitoring.uptime.searchPlaceholder') }}
            </label>
            <TfoInput
              v-model="searchQuery"
              :placeholder="t('monitoring.uptime.searchPlaceholder')"
              icon="carbon:search"
              class="filter-select"
              @keyup.enter="handleSearch"
            />
          </div>
          <div class="filter-item">
            <label class="filter-label">
              <TfoIcon icon="carbon:status-change" />
              {{ t('monitoring.uptime.filters.status') }}
            </label>
            <TfoSelect
              v-model:value="filterStatus"
              :options="statusOptions"
              :placeholder="t('monitoring.uptime.filters.status')"
              size="small"
              class="filter-select"
              @update:value="handleSearch"
            />
          </div>
          <div class="filter-item">
            <label class="filter-label">
              <TfoIcon icon="carbon:categories" />
              {{ t('monitoring.uptime.filters.type') }}
            </label>
            <TfoSelect
              v-model:value="filterType"
              :options="typeOptions"
              :placeholder="t('monitoring.uptime.filters.type')"
              size="small"
              class="filter-select"
              @update:value="handleSearch"
            />
          </div>
          <div class="filter-item">
            <label class="filter-label">
              <TfoIcon icon="carbon:tree-view" />
              {{ t('monitoring.uptime.filters.grouping') }}
            </label>
            <TfoSelect
              v-model:value="groupingMode"
              :options="groupingModeOptions"
              size="small"
              class="filter-select"
            />
          </div>
        </div>
      </TfoFilterSection>


      <!-- Overview: severity banner + availability donut + slowest monitors -->
      <UptimeOverviewSection
        :banner="banner"
        :has-issues="hasIssues"
        :health-segments="healthSegments"
        :slowest-monitors="slowestMonitors"
        :loading="loading"
        @select-slow="handleSelectSlow"
      />

      <!-- Uptime & SSL Trend Graphs -->
      <div class="graphs-section">
        <UptimeGraphs
          :monitors="monitors"
          :monitor="selectedMonitor"
        />
      </div>

      <!-- Data Table Section — standard TfoDataTable built-in toolbar -->
      <!-- datatableId: UPT30001 — tree passthrough -->
      <TfoDataTable
        :key="`table-v${dataVersion}`"
        class="uptime-tree-table"
        :title="t('monitoring.uptime.monitorsTitle')"
        icon="meter"
        :columns="columns"
        :data="groupedMonitors"
        :loading="loading"
        :remote="groupingMode === 'none'"
        :item-count="paginationConfig.itemCount"
        :page="paginationConfig.page"
        :page-size="paginationConfig.pageSize"
        :page-sizes="paginationConfig.pageSizes"
        show-count
        :count-label="t('monitoring.uptime.monitorsCountLabel')"
        exportable
        export-filename="uptime-monitors"
        :export-data="monitors"
        :scroll-x="1420"
        :row-key="(row) => row.id"
        children-key="children"
        :indent="24"
        :default-expand-all="true"
        :cascade="false"
        @update:page="paginationConfig.onChange"
        @update:page-size="paginationConfig.onUpdatePageSize"
      />

      <!-- Monitor Form Modal (Create/Edit) -->
      <MonitorFormModal
        v-model:show="showFormModal"
        :monitor="editingMonitor"
        :notification-channels="alertsStore.notificationChannels"
        @save="handleFormSave"
      />
    </div>

    <!-- Detail Panel Drawer -->
    <MonitorDetailPanel
      :show="showDetailDrawer"
      :monitor="selectedMonitor"
      @update:show="(val) => { if (!val) closeDetailPanel(); }"
      @edit="openEditModal"
      @pause="handlePause"
      @resume="handleResume"
      @delete="handleDelete"
      @view-logs="handleViewLogs"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/uptime/index.scss"></style>
