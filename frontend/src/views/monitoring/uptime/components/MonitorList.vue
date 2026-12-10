<script setup lang="ts">
/**
 * MonitorList View
 * Task 11: Create MonitorList view
 *
 * Features:
 * - Filter controls for name, type, status
 * - Pagination controls
 * - MonitorCard component to display each monitor
 * - Click handler to navigate to MonitorDetail
 * - Empty state display when no monitors exist
 * - Loading state while fetching
 * - Error messages with retry button
 *
 * Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7
 */

import { ref, computed, onMounted, onUnmounted, watch } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import {
  NButton,
  NInput,
  NSpace,
  NPagination,
  NSpin,
  NEmpty,
  NAlert,
  useMessage,
} from "naive-ui";
import type { SelectOption } from "naive-ui";
import { TfoSelect } from "@/platform";
import { useUptimeStore, useAppStore } from "@/store";
import MonitorCard from "@/components/monitoring/MonitorCard.vue";
import type { MonitorStatus, MonitorType } from "@/types/uptime";
import { MONITOR_STATUS, MONITOR_TYPES } from "@/types/uptime";

const router = useRouter();
const message = useMessage();
const uptimeStore = useUptimeStore();
const appStore = useAppStore();
const { t } = useI18n();

// ==================== FILTERS ====================

const nameFilter = ref("");
const statusFilter = ref<MonitorStatus | null>(null);
const typeFilter = ref<MonitorType | null>(null);

// Filter options
const statusOptions = computed<SelectOption[]>(() => [
  { label: t("monitoring.uptime.filters.allStatus"), value: undefined as any },
  ...Object.entries(MONITOR_STATUS).map(([key, val]) => ({
    label: val.label,
    value: key as MonitorStatus,
  })),
]);

const typeOptions = computed<SelectOption[]>(() => [
  { label: t("monitoring.uptime.filters.allTypes"), value: undefined as any },
  ...Object.entries(MONITOR_TYPES).map(([key, val]) => ({
    label: val.label,
    value: key as MonitorType,
  })),
]);

// ==================== COMPUTED ====================

const monitors = computed(() => uptimeStore.monitors);
const loading = computed(() => uptimeStore.loading);
const error = computed(() => uptimeStore.error);
const total = computed(() => uptimeStore.total);
const page = computed(() => uptimeStore.page);
const pageSize = computed(() => uptimeStore.pageSize);
const totalPages = computed(() => uptimeStore.totalPages);

const hasFilters = computed(
  () =>
    nameFilter.value !== "" ||
    statusFilter.value !== null ||
    typeFilter.value !== null,
);

const isEmpty = computed(() => !loading.value && monitors.value.length === 0);

const isEmptyWithFilters = computed(() => isEmpty.value && hasFilters.value);

const isEmptyWithoutFilters = computed(
  () => isEmpty.value && !hasFilters.value,
);

// ==================== METHODS ====================

async function fetchMonitors() {
  try {
    await uptimeStore.fetchMonitors({
      name: nameFilter.value || undefined,
      status: statusFilter.value || undefined,
      type: typeFilter.value || undefined,
    });
  } catch (err: any) {
    console.error("[MonitorList] Failed to fetch monitors:", err);
  }
}

function handleSearch() {
  uptimeStore.setPage(1);
  fetchMonitors();
}

function handleClearFilters() {
  nameFilter.value = "";
  statusFilter.value = null;
  typeFilter.value = null;
  uptimeStore.clearFilters();
}

function handlePageChange(newPage: number) {
  uptimeStore.setPage(newPage);
}

function handlePageSizeChange(newPageSize: number) {
  uptimeStore.setPageSize(newPageSize);
}

function handleMonitorClick(monitorId: string) {
  // Navigate to uptime monitoring view with the monitor selected
  // The uptime view will handle showing the detail panel
  router.push({
    name: "UptimeMonitoring",
    query: { monitorId },
  });
}

function handleRetry() {
  fetchMonitors();
}

// ==================== LIFECYCLE ====================

// Auto-refresh timer driven by the global refresh interval. The monitor list is not
// time-range scoped, so there is no global-time-range watcher here.
let refreshTimer: ReturnType<typeof setInterval> | null = null;
function startRefreshTimer() {
  if (refreshTimer) clearInterval(refreshTimer);
  if (appStore.refreshInterval > 0) {
    refreshTimer = setInterval(() => fetchMonitors(), appStore.refreshInterval);
  }
}

onMounted(() => {
  fetchMonitors();
  startRefreshTimer();
});

onUnmounted(() => {
  if (refreshTimer) clearInterval(refreshTimer);
});

// Watch filters and refetch
watch([statusFilter, typeFilter], () => {
  handleSearch();
});

// Restart the timer whenever the refresh interval changes
watch(() => appStore.refreshInterval, () => startRefreshTimer());
</script>

<template>
  <div
    class="monitor-list-view"
    role="main"
    :aria-label="t('monitoring.uptime.list.ariaList')"
  >
    <!-- Header -->
    <div class="view-header">
      <div class="header-left">
        <h1 class="view-title">
          <TfoIcon
            icon="carbon:activity"
            class="title-icon"
            aria-hidden="true"
          />
          {{ t('monitoring.uptime.list.title') }}
        </h1>
        <p class="view-subtitle">
          {{ t('monitoring.uptime.subtitle') }}
        </p>
      </div>
      <div class="header-right">
        <NButton
          type="primary"
          :aria-label="t('monitoring.uptime.list.ariaAddNew')"
          @click="router.push({ name: 'UptimeMonitoring' })"
        >
          <template #icon>
            <TfoIcon
              icon="carbon:add"
              aria-hidden="true"
            />
          </template>
          {{ t('monitoring.uptime.actions.addMonitor') }}
        </NButton>
      </div>
    </div>

    <!-- Filters -->
    <div
      class="filters-section"
      role="search"
      :aria-label="t('monitoring.uptime.list.ariaFilters')"
    >
      <NSpace
        align="center"
        :size="12"
        :wrap="false"
      >
        <NInput
          v-model:value="nameFilter"
          :placeholder="t('monitoring.uptime.list.searchByName')"
          clearable
          style="width: 240px"
          :aria-label="t('monitoring.uptime.list.ariaSearchByName')"
          @keyup.enter="handleSearch"
        >
          <template #prefix>
            <TfoIcon
              icon="carbon:search"
              aria-hidden="true"
            />
          </template>
        </NInput>

        <TfoSelect
          v-model:value="statusFilter"
          :options="statusOptions"
          :placeholder="t('monitoring.uptime.list.filterByStatus')"
          clearable
          style="width: 160px"
          :aria-label="t('monitoring.uptime.list.ariaFilterByStatus')"
        />

        <TfoSelect
          v-model:value="typeFilter"
          :options="typeOptions"
          :placeholder="t('monitoring.uptime.list.filterByType')"
          clearable
          style="width: 160px"
          :aria-label="t('monitoring.uptime.list.ariaFilterByType')"
        />

        <NButton
          :aria-label="t('monitoring.uptime.list.ariaApplyFilters')"
          @click="handleSearch"
        >
          <template #icon>
            <TfoIcon
              icon="carbon:search"
              aria-hidden="true"
            />
          </template>
          {{ t('common.search') }}
        </NButton>

        <NButton
          v-if="hasFilters"
          :aria-label="t('monitoring.uptime.list.ariaClearFilters')"
          @click="handleClearFilters"
        >
          <template #icon>
            <TfoIcon
              icon="carbon:close"
              aria-hidden="true"
            />
          </template>
          {{ t('common.clear') }}
        </NButton>

        <NButton
          :aria-label="t('monitoring.uptime.list.ariaRefresh')"
          @click="fetchMonitors"
        >
          <template #icon>
            <TfoIcon
              icon="carbon:renew"
              aria-hidden="true"
            />
          </template>
          {{ t('common.refresh') }}
        </NButton>
      </NSpace>
    </div>

    <!-- Error State -->
    <NAlert
      v-if="error && !loading"
      type="error"
      class="error-alert"
      closable
      role="alert"
      aria-live="assertive"
      @close="uptimeStore.clearErrors()"
    >
      <template #header>
        <div class="error-header">
          <TfoIcon
            icon="carbon:warning"
            class="error-icon"
            aria-hidden="true"
          />
          <span>{{ t('monitoring.uptime.errors.loadListFailed') }}</span>
        </div>
      </template>
      <div class="error-content">
        <p>{{ error }}</p>
        <NButton
          size="small"
          type="primary"
          :aria-label="t('monitoring.uptime.list.ariaRetry')"
          @click="handleRetry"
        >
          <template #icon>
            <TfoIcon
              icon="carbon:renew"
              aria-hidden="true"
            />
          </template>
          {{ t('monitoring.uptime.actions.retry') }}
        </NButton>
      </div>
    </NAlert>

    <!-- Loading State -->
    <div
      v-if="loading"
      class="loading-container"
      role="status"
      aria-live="polite"
      :aria-label="t('monitoring.uptime.list.ariaLoading')"
    >
      <NSpin size="large">
        <template #description>
          {{ t('monitoring.uptime.list.loading') }}
        </template>
      </NSpin>
    </div>

    <!-- Empty State - No Monitors -->
    <div
      v-else-if="isEmptyWithoutFilters"
      class="empty-container"
    >
      <NEmpty
        :description="t('monitoring.uptime.list.emptyTitle')"
        size="large"
      >
        <template #icon>
          <TfoIcon
            icon="carbon:activity"
            style="font-size: 64px; color: var(--n-icon-color)"
          />
        </template>
        <template #extra>
          <p class="empty-message">
            {{ t('monitoring.uptime.list.emptyMessage') }}
          </p>
          <NButton
            type="primary"
            @click="router.push({ name: 'UptimeMonitoring' })"
          >
            <template #icon>
              <TfoIcon icon="carbon:add" />
            </template>
            {{ t('monitoring.uptime.actions.createMonitor') }}
          </NButton>
        </template>
      </NEmpty>
    </div>

    <!-- Empty State - No Results -->
    <div
      v-else-if="isEmptyWithFilters"
      class="empty-container"
    >
      <NEmpty
        :description="t('monitoring.uptime.list.noResultsTitle')"
        size="large"
      >
        <template #icon>
          <TfoIcon
            icon="carbon:search"
            style="font-size: 64px; color: var(--n-icon-color)"
          />
        </template>
        <template #extra>
          <p class="empty-message">
            {{ t('monitoring.uptime.list.noResultsMessage') }}
          </p>
          <NButton @click="handleClearFilters">
            <template #icon>
              <TfoIcon icon="carbon:close" />
            </template>
            {{ t('monitoring.uptime.actions.clearFilters') }}
          </NButton>
        </template>
      </NEmpty>
    </div>

    <!-- Monitor Grid -->
    <div
      v-else
      class="monitors-grid"
      role="list"
      :aria-label="t('monitoring.uptime.list.ariaCards')"
    >
      <MonitorCard
        v-for="monitor in monitors"
        :key="monitor.id"
        :monitor="monitor"
        :show-stats="true"
        role="listitem"
        @click="handleMonitorClick"
      />
    </div>

    <!-- Pagination -->
    <div
      v-if="!isEmpty && !loading"
      class="pagination-container"
      role="navigation"
      :aria-label="t('monitoring.uptime.list.ariaPagination')"
    >
      <NPagination
        :page="page"
        :page-size="pageSize"
        :page-count="totalPages"
        :item-count="total"
        show-size-picker
        show-quick-jumper
        @update:page="handlePageChange"
        @update:page-size="handlePageSizeChange"
      >
        <template #prefix="{ itemCount }">
          <span
            class="pagination-prefix"
            aria-live="polite"
          >{{ t('monitoring.uptime.totalCount', { n: itemCount }) }}</span>
        </template>
      </NPagination>
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/uptime/components/MonitorList.scss"></style>
