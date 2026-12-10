<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import { useInfraStore, useAgentStore, useAppStore } from "@/store";
import { getTimeRangeTitleSuffix } from "@/utils";
import { useStatPanelsFromRegistry } from "@/composables/useStatPanelsFromRegistry";
import { InfraVmFilterSection } from "./infra-components";
import {
  AgentSection,
  InfraSection,
  HostMapSection,
  ResourcesSection,
  AnalyticsSection,
  LatestAgentsSection,
} from "./overview-components";

const { t } = useI18n();
const router = useRouter();
const infraStore = useInfraStore();
const agentStore = useAgentStore();
const appStore = useAppStore();

// Filter bindings to store
const selectedProvider = computed({
  get: () => infraStore.selectedProvider,
  set: (val) => infraStore.setProvider(val),
});

const selectedRegion = computed({
  get: () => infraStore.selectedRegion,
  set: (val) => infraStore.setRegion(val),
});

const selectedStatus = computed({
  get: () => infraStore.selectedStatus,
  set: (val) => infraStore.setStatus(val),
});

const selectedVM = computed({
  get: () => infraStore.selectedVMFilter,
  set: (val) => infraStore.setVMFilter(val),
});

// Time range for stat panels
const timeRange = computed(() => appStore.globalTimeRange);

// Time range suffix for child components (e.g., "(1h)")
const timeRangeSuffix = computed(() =>
  getTimeRangeTitleSuffix(timeRange.value.start, timeRange.value.end),
);

// Fetch data on mount
onMounted(() => {
  infraStore.fetchVirtualMachines();
  agentStore.fetchAgents();
});

// Refresh when global time range changes
watch(
  () => appStore.globalTimeRange,
  () => {
    infraStore.fetchVirtualMachines();
    agentStore.fetchAgents();
  },
  { deep: true },
);

// Auto-refresh timer follows the global refresh interval
let refreshTimer: ReturnType<typeof setInterval> | null = null;
function startRefreshTimer() {
  if (refreshTimer) clearInterval(refreshTimer);
  if (appStore.refreshInterval > 0) {
    refreshTimer = setInterval(() => {
      infraStore.fetchVirtualMachines();
      agentStore.fetchAgents();
    }, appStore.refreshInterval);
  }
}
onMounted(() => startRefreshTimer());
onUnmounted(() => {
  if (refreshTimer) clearInterval(refreshTimer);
});
watch(() => appStore.refreshInterval, () => startRefreshTimer());

// Refresh functionality
const refreshing = ref(false);

async function handleRefresh() {
  refreshing.value = true;
  await Promise.all([infraStore.refreshData(), agentStore.refreshData()]);
  setTimeout(() => {
    refreshing.value = false;
  }, 500);
}

function applyFilters() {
  // Filters are reactive, so they apply automatically via computed properties
  handleRefresh();
}

// Resource utilization percentages
const cpuUtilization = computed(() => {
  if (infraStore.metrics.totalCPU === 0) return 0;
  return Math.round(
    (infraStore.metrics.usedCPU / infraStore.metrics.totalCPU) * 100,
  );
});

const memoryUtilization = computed(() => {
  if (infraStore.metrics.totalMemory === 0) return 0;
  return Math.round(
    (infraStore.metrics.usedMemory / infraStore.metrics.totalMemory) * 100,
  );
});

const diskUtilization = computed(() => {
  if (infraStore.metrics.totalDisk === 0) return 0;
  return Math.round(
    (infraStore.metrics.usedDisk / infraStore.metrics.totalDisk) * 100,
  );
});

const networkTotal = computed(() => {
  return infraStore.metrics.networkIn + infraStore.metrics.networkOut;
});

// Top 10 Resource Consumers (already filtered by store's filteredVMs)
const topCPUConsumers = computed(() => {
  return [...infraStore.filteredVMs]
    .sort((a, b) => b.cpu.usage - a.cpu.usage)
    .slice(0, 10);
});

const topMemoryConsumers = computed(() => {
  return [...infraStore.filteredVMs]
    .sort((a, b) => b.memory.usedPercent - a.memory.usedPercent)
    .slice(0, 10);
});

const topDiskConsumers = computed(() => {
  return [...infraStore.filteredVMs]
    .sort((a, b) => b.disk.usedPercent - a.disk.usedPercent)
    .slice(0, 10);
});

const topNetworkConsumers = computed(() => {
  return [...infraStore.filteredVMs]
    .sort(
      (a, b) =>
        b.network.bytesIn +
        b.network.bytesOut -
        (a.network.bytesIn + a.network.bytesOut),
    )
    .slice(0, 10);
});

// Latest 10 monitored agents (filtered by infraStore's provider/region/status/vm + agentStore's status)
const latestAgents = computed(() => {
  let agents = [...agentStore.filteredAgents];

  // Also filter by infraStore's provider (sync with page filter)
  if (selectedProvider.value.length) {
    agents = agents.filter((a) =>
      selectedProvider.value.includes(a.host?.provider || ""),
    );
  }

  if (selectedRegion.value.length) {
    agents = agents.filter((a) =>
      selectedRegion.value.includes(a.host?.region || ""),
    );
  }

  if (selectedStatus.value.length) {
    agents = agents.filter((a) => {
      const statusMap: Record<string, string> = {
        online: "running",
        warning: "running",
        offline: "stopped",
      };
      const mappedStatus = statusMap[a.status] || a.status;
      return selectedStatus.value.some((s) => s === mappedStatus);
    });
  }

  if (selectedVM.value.length) {
    agents = agents.filter((a) =>
      selectedVM.value.some((v) => a.systemInfo.hostname === v || a.name === v),
    );
  }

  return agents
    .sort(
      (a, b) => new Date(b.lastSeen).getTime() - new Date(a.lastSeen).getTime(),
    )
    .slice(0, 10);
});

// Navigate to detail pages
function navigateToResource(page: "cpu" | "ram" | "storage" | "network") {
  router.push(`/monitoring/infra/${page}`);
}

function navigateToAgent() {
  router.push("/monitoring/agent");
}

// Section info for badges
const sectionInfo = computed(() => ({
  agent: { count: 4, label: t("monitoring.infra.overview.badge.cards"), color: "primary" },
  infra: { count: 4, label: t("monitoring.infra.overview.badge.cards"), color: "info" },
  resources: { count: 4, label: t("monitoring.infra.overview.badge.charts"), color: "success" },
  analytics: { count: 4, label: t("monitoring.infra.overview.badge.lists"), color: "warning" },
  latestAgents: {
    count: latestAgents.value.length,
    label: t("monitoring.infra.overview.badge.agents"),
    color: "error",
  },
}));

// Stat cards for header from registry (INF20001-INF20004)
const statCards = useStatPanelsFromRegistry(
  ["INF20001", "INF20002", "INF20003", "INF20004"],
  {
    INF20001: computed(() => infraStore.metrics.totalVMs),
    INF20002: computed(() => agentStore.onlineAgents),
    INF20003: computed(() => cpuUtilization.value),
    INF20004: computed(() => memoryUtilization.value),
  },
  undefined,
  { sizeOverride: "default" },
);
</script>

<template>
  <div class="page">
    <!-- Page Header -->
    <TfoPageHeader
      :title="t('monitoring.infra.overview.title')"
      :subtitle="t('monitoring.infra.overview.subtitle')"
    />

    <!-- Stat Cards -->
    <div class="stat-cards-grid">
      <TfoStatCard v-for="stat in statCards" :key="stat.title" v-bind="stat" />
    </div>

    <!-- Filter Section — shared VM filter (same store-backed 6 filters as the
         CPU/RAM/Storage/Network pages) for a consistent design. -->
    <InfraVmFilterSection
      :filtered-count="infraStore.filteredVMs.length"
      :total-count="infraStore.virtualMachines.length"
      @apply="applyFilters"
      @refresh="handleRefresh"
    />

    <!-- Agent Section -->
    <AgentSection
      :total-agents="agentStore.agentCount"
      :online-agents="agentStore.onlineAgents"
      :offline-agents="agentStore.offlineAgents"
      :warning-agents="agentStore.warningAgents"
      :time-range-suffix="timeRangeSuffix"
      :badge-count="sectionInfo.agent.count"
      :badge-label="sectionInfo.agent.label"
      :badge-color="sectionInfo.agent.color"
      @navigate="navigateToAgent"
    />

    <!-- Infrastructure Section -->
    <InfraSection
      :total-v-ms="infraStore.metrics.totalVMs"
      :running-v-ms="infraStore.metrics.runningVMs"
      :stopped-v-ms="infraStore.metrics.stoppedVMs"
      :total-c-p-u="infraStore.metrics.totalCPU"
      :time-range-suffix="timeRangeSuffix"
      :badge-count="sectionInfo.infra.count"
      :badge-label="sectionInfo.infra.label"
      :badge-color="sectionInfo.infra.color"
    />

    <!-- Host Map Section — honeycomb host inventory + per-region density grid -->
    <HostMapSection />

    <!-- Resources Section -->
    <ResourcesSection
      :metrics="infraStore.metrics"
      :cpu-utilization="cpuUtilization"
      :memory-utilization="memoryUtilization"
      :disk-utilization="diskUtilization"
      :network-total="networkTotal"
      :badge-count="sectionInfo.resources.count"
      :badge-label="sectionInfo.resources.label"
      :badge-color="sectionInfo.resources.color"
      @navigate="navigateToResource"
    />

    <!-- Analytics Section -->
    <AnalyticsSection
      :top-c-p-u-consumers="topCPUConsumers"
      :top-memory-consumers="topMemoryConsumers"
      :top-disk-consumers="topDiskConsumers"
      :top-network-consumers="topNetworkConsumers"
      :badge-count="sectionInfo.analytics.count"
      :badge-label="sectionInfo.analytics.label"
      :badge-color="sectionInfo.analytics.color"
    />

    <!-- Latest Agents Section -->
    <LatestAgentsSection
      :agents="latestAgents"
      :badge-count="sectionInfo.latestAgents.count"
      :badge-label="sectionInfo.latestAgents.label"
      :badge-color="sectionInfo.latestAgents.color"
      @navigate="navigateToAgent"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/infra/overview.scss"></style>
