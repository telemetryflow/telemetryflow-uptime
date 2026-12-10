<script setup lang="ts">
import { computed, onMounted, onUnmounted, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { watchDebounced } from "@vueuse/core";
import { useAppStore, useLogsStore } from "@/store";
import { buildTfqlFromUrlParams } from "@/utils";
import { TfoIcon, TfoPageHeader, TfoCard } from "@/platform";
import {
  LogsDiscoverTab,
  LogsPatternsTab,
  LogsStreamTab,
  LogsAnalyticsTab,
  LogsAlertsTab,
} from "./components";
import type { LogsTabType } from "@/types";

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const appStore = useAppStore();
const logsStore = useLogsStore();

const tabs: Array<{ name: LogsTabType; label: string; icon: string }> = [
  { name: "discover", label: t("telemetry.logs.tabs.discover"), icon: "search" },
  { name: "patterns", label: t("telemetry.logs.tabs.patterns"), icon: "data-enrichment" },
  { name: "stream", label: t("telemetry.logs.tabs.stream"), icon: "data-vis-4" },
  { name: "analytics", label: t("telemetry.logs.tabs.analytics"), icon: "analytics" },
  { name: "alerts", label: t("telemetry.logs.tabs.alerts"), icon: "notification" },
];

const firingAlertsCount = computed(
  () => logsStore.triggeredAlerts.filter((a) => a.status === "firing").length,
);

onMounted(async () => {
  const { start, end } = appStore.globalTimeRange;
  const queryString = buildTfqlFromUrlParams(route.query);

  if (queryString) {
    logsStore.setKqlQuery(queryString);
  }

  const tabFromQuery = route.query.tab as string;
  if (tabFromQuery && tabs.some((t) => t.name === tabFromQuery)) {
    logsStore.setActiveTab(tabFromQuery as LogsTabType);
  }

  await Promise.allSettled([
    logsStore.fetchServices(),
    logsStore.fetchSources(),
    logsStore.fetchLogs({ start, end }),
    logsStore.fetchVolume(start, end),
    logsStore.fetchStats(start, end),
  ]);

  if (queryString) {
    await logsStore.searchLogs(queryString, start, end);
  }
});

async function fetchLogs() {
  const signal = logsStore.createFetchSignal();
  const { start, end } = appStore.globalTimeRange;
  await Promise.allSettled([
    logsStore.fetchLogs({ start, end }, signal),
    logsStore.fetchVolume(start, end, signal),
    logsStore.fetchStats(start, end, signal),
  ]);
}

async function fetchAllForTimeRange() {
  const { start, end } = appStore.globalTimeRange;
  const tab = logsStore.activeTab;

  fetchLogs();

  if (tab === "patterns" || tab === "analytics") {
    logsStore.fetchAnalytics(start, end);
  }
}

watchDebounced(
  () => appStore.globalTimeRange,
  () => {
    fetchAllForTimeRange();
  },
  { debounce: 500, deep: true },
);

// ── Auto-refresh timer (global refresh interval) ──
// Refreshes the shared logs store (logs/volume/stats + analytics for the
// relevant tabs); all tabs read from this store. The Stream tab manages its
// own live streaming and is intentionally not driven by this timer.
let refreshTimer: ReturnType<typeof setInterval> | null = null;

function startTimer() {
  if (refreshTimer) clearInterval(refreshTimer);
  if (appStore.refreshInterval > 0) {
    refreshTimer = setInterval(fetchAllForTimeRange, appStore.refreshInterval);
  }
}

onMounted(() => startTimer());
onUnmounted(() => { if (refreshTimer) clearInterval(refreshTimer); });
watch(() => appStore.refreshInterval, () => startTimer());

watch(
  () => route.query,
  (newQuery) => {
    const queryString = buildTfqlFromUrlParams(newQuery);
    if (queryString && queryString !== logsStore.kqlQuery) {
      logsStore.setKqlQuery(queryString);
      const { start, end } = appStore.globalTimeRange;
      logsStore.searchLogs(queryString, start, end);
    }
  },
  { deep: true },
);

watch(
  () => route.query.tab,
  (newTab) => {
    if (newTab && tabs.some((t) => t.name === newTab)) {
      logsStore.setActiveTab(newTab as LogsTabType);
    }
  },
);

function handleTabChange(tabName: LogsTabType) {
  const prev = logsStore.activeTab;
  logsStore.setActiveTab(tabName);
  router.replace({ query: { ...route.query, tab: tabName } });

  if (
    (tabName === "patterns" || tabName === "analytics") &&
    prev !== tabName
  ) {
    const { start, end } = appStore.globalTimeRange;
    logsStore.fetchAnalytics(start, end);
  }
}
</script>

<template>
  <div class="page logs-page">
    <TfoPageHeader
      :title="t('telemetry.logs.title')"
      :subtitle="t('telemetry.logs.subtitle')"
    />

    <div class="logs-tabs-card">
      <n-tabs
        :value="logsStore.activeTab"
        type="segment"
        animated
        class="logs-tabs"
        @update:value="handleTabChange"
      >
        <n-tab-pane
          v-for="tab in tabs"
          :key="tab.name"
          :name="tab.name"
        >
          <template #tab>
            <div class="tab-label">
              <TfoIcon
                :icon="tab.icon"
                class="tab-icon"
              />
              <span>{{ tab.label }}</span>
              <n-badge
                v-if="tab.name === 'alerts' && firingAlertsCount > 0"
                :value="firingAlertsCount"
                type="error"
                :max="99"
              />
              <n-badge
                v-if="tab.name === 'stream' && logsStore.isStreaming"
                dot
                type="success"
              />
            </div>
          </template>

          <div class="tab-content">
            <LogsDiscoverTab v-if="tab.name === 'discover'" />
            <LogsPatternsTab v-else-if="tab.name === 'patterns'" />
            <LogsStreamTab v-else-if="tab.name === 'stream'" />
            <LogsAnalyticsTab v-else-if="tab.name === 'analytics'" />
            <LogsAlertsTab v-else-if="tab.name === 'alerts'" />
          </div>
        </n-tab-pane>
      </n-tabs>
    </div>
  </div>
</template>
