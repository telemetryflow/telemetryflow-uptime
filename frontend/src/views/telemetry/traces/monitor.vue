<script setup lang="ts">
import { onMounted, onUnmounted, watch } from "vue";
import { useI18n } from "vue-i18n";
import { TfoPageHeader } from "@/platform";
import { TraceMonitorTab } from "./components";
import TracesTabNav from "./components/TracesTabNav.vue";
import { useAppStore, useTracesStore } from "@/store";
import type { SpanKind } from "@/types";

const { t } = useI18n();
const appStore = useAppStore();
const tracesStore = useTracesStore();

/** Load RED / operation metrics for the currently selected monitor service. */
async function loadMonitorMetrics() {
  if (!tracesStore.monitorService) return;
  const { start, end } = appStore.globalTimeRange;
  await Promise.all([
    tracesStore.fetchMonitorMetrics(start, end),
    tracesStore.fetchOperationMetrics(start, end),
  ]);
}

onMounted(async () => {
  // Ensure the service list is available (standalone route may load first)
  if (tracesStore.services.length === 0) {
    await tracesStore.fetchServices();
  }
  // Default to the first service so the monitor is populated on entry
  if (!tracesStore.monitorService && tracesStore.services.length > 0) {
    tracesStore.setMonitorService(tracesStore.services[0]);
  }
  await loadMonitorMetrics();
  startTimer();
});

// Monitor handlers
async function handleMonitorServiceChange(service: string | null) {
  tracesStore.setMonitorService(service);
  await loadMonitorMetrics();
}

async function handleMonitorSpanKindChange(spanKind: SpanKind | null) {
  tracesStore.setMonitorSpanKind(spanKind);
  await loadMonitorMetrics();
}

// ── Auto-refresh timer (bound to appStore.refreshInterval) ──
let refreshTimer: ReturnType<typeof setInterval> | null = null;

function startTimer() {
  if (refreshTimer) clearInterval(refreshTimer);
  if (appStore.refreshInterval > 0) {
    refreshTimer = setInterval(loadMonitorMetrics, appStore.refreshInterval);
  }
}

onUnmounted(() => {
  if (refreshTimer) clearInterval(refreshTimer);
});

// Refetch on global time range changes only — service/spanKind changes are
// handled directly by handleMonitorServiceChange / handleMonitorSpanKindChange
// to avoid a double-fetch race (handler + watcher firing concurrently).
watch(() => appStore.globalTimeRange, () => loadMonitorMetrics());
watch(() => appStore.refreshInterval, () => startTimer());
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('telemetry.traces.monitor')"
      :subtitle="t('telemetry.traces.subtitle')"
    />

    <TracesTabNav />

    <TraceMonitorTab
      :services="tracesStore.services"
      :monitor-metrics="tracesStore.monitorMetrics"
      :operation-metrics="tracesStore.operationMetrics"
      :loading="tracesStore.loading"
      :selected-service="tracesStore.monitorService"
      :selected-span-kind="tracesStore.monitorSpanKind"
      @service-change="handleMonitorServiceChange"
      @span-kind-change="handleMonitorSpanKindChange"
    />
  </div>
</template>
