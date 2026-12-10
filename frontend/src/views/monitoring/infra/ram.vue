<script setup lang="ts">
// VM Memory Monitoring — thin orchestrator (Agent Monitoring pattern):
// TfoPageHeader → TfoStatCard row → shared InfraVmFilterSection → VMRamGraphs →
// TfoDataTable (built-in toolbar) → InfraVMDetailsPanel. All data/logic lives in
// the shared useInfraMetricData composable; columns via the shared builder.
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import { TfoPageHeader, TfoStatCard, TfoDataTable } from "@/platform";
import { InfraVMDetailsPanel, VMRamGraphs, InfraVmFilterSection } from "./infra-components";
import { useInfraMetricData } from "./useInfraMetricData";
import { buildInfraColumns, type VMColumn } from "./infraVmColumns";
import {
  STAT_PANEL_ICONS,
  createStatPanelWithTrendAndTimeRange,
  type StatPanelConfig,
} from "@/utils";
import { formatBytes, formatPercent } from "@/utils/format";
import { getMemoryStatus } from "@/utils/status";
import type { InfraVirtualMachine } from "@/types/agent";

const { t } = useI18n();

const {
  infraStore,
  statCards,
  handleRefresh,
  filteredData,
  detailVM,
  showDetailPanel,
  handleRowClick,
  handleViewLogs,
  applyFilters,
} = useInfraMetricData({
  exportSlug: "vm-ram-monitoring",
  statCards: ({ timeRange, runningVMs }) => {
    const vms = runningVMs.value;
    const usages = vms.map((vm) => vm.memory.usedPercent);
    const avg = usages.length ? usages.reduce((s, u) => s + u, 0) / usages.length : 0;
    const high = vms.filter((vm) => vm.memory.usedPercent > 80).length;
    const utilization = infraStore.metrics.totalMemory === 0
      ? 0
      : (infraStore.metrics.usedMemory / infraStore.metrics.totalMemory) * 100;
    const s = (c: Partial<StatPanelConfig> & { title: string }, trend = false) =>
      createStatPanelWithTrendAndTimeRange({ size: "small", ...c } as StatPanelConfig, 0, timeRange.value, trend);
    return [
      s({ title: t("monitoring.infra.stat.runningVMs"), value: infraStore.metrics.runningVMs, icon: STAT_PANEL_ICONS.vm, color: "success" }),
      s({ title: t("monitoring.infra.stat.stoppedVMs"), value: infraStore.metrics.stoppedVMs, icon: STAT_PANEL_ICONS.warning, color: "error" }),
      s({ title: t("monitoring.infra.stat.totalMemory"), value: formatBytes(infraStore.metrics.totalMemory), unit: "bytes", icon: STAT_PANEL_ICONS.memory, color: "primary" }),
      s({ title: t("monitoring.infra.stat.usedMemory"), value: formatBytes(infraStore.metrics.usedMemory), unit: "bytes", icon: STAT_PANEL_ICONS.memory, color: "purple" }, true),
      s({ title: t("monitoring.infra.stat.memoryUtilization"), value: utilization.toFixed(1), unit: "%", icon: STAT_PANEL_ICONS.chart, color: "error" }, true),
      s({ title: t("monitoring.infra.stat.avgMemoryUsage"), value: avg.toFixed(1), unit: "%", icon: "carbon:chart-average", color: "warning" }, true),
      s({ title: t("monitoring.infra.stat.highMemoryVms"), value: high, unit: "vms", icon: STAT_PANEL_ICONS.warning, color: "error" }, true),
      s({ title: t("monitoring.infra.stat.freeMemory"), value: formatBytes(infraStore.metrics.totalMemory - infraStore.metrics.usedMemory), unit: "bytes", icon: STAT_PANEL_ICONS.memory, color: "success" }),
    ];
  },
});

const metricColumns = computed<VMColumn[]>(() => [
  { title: t("monitoring.infra.table.memory.title"), subtitle: t("monitoring.infra.table.totalCapacity"), key: "memory", width: 120, align: "center", sorter: (a, b) => a.memory.total - b.memory.total, render: (row) => formatBytes(row.memory.total) },
  {
    title: t("monitoring.infra.table.memUsage.title"), subtitle: t("monitoring.infra.table.usedTotal"), key: "memory.usage", width: 180, align: "center",
    sorter: (a, b) => a.memory.used - b.memory.used,
    render: (row) => `${formatBytes(row.memory.used)} / ${formatBytes(row.memory.total)}`,
  },
  {
    title: t("monitoring.infra.table.memUtilization.title"), subtitle: t("monitoring.infra.table.currentUtilization"), key: "memory.utilization", width: 160, align: "center",
    sorter: (a, b) => a.memory.usedPercent - b.memory.usedPercent,
    render: (row) => {
      const colorMap: Record<string, string> = { success: "#22c55e", warning: "#f59e0b", error: "#ef4444" };
      const color = colorMap[getMemoryStatus(row.memory.usedPercent)] ?? "#6b7280";
      return h("span", { style: { padding: "2px 8px", borderRadius: "4px", fontSize: "0.75rem", fontWeight: 600, background: `${color}20`, color } }, formatPercent(row.memory.usedPercent));
    },
  },
]);

const columns = computed(() => buildInfraColumns(metricColumns.value, (row: InfraVirtualMachine) => handleRowClick(row)));
</script>

<template>
  <div class="k8s-page">
    <TfoPageHeader
      :title="t('monitoring.infra.memory.title')"
      :subtitle="t('monitoring.infra.memory.subtitle')"
    />

    <div class="stats-panel-grid">
      <TfoStatCard
        v-for="card in statCards"
        :key="card.title"
        :label="card.title"
        :value="card.value"
        :icon="card.icon"
        :accent="card.accent ?? (card.color && card.color !== 'purple' ? (card.color as any) : 'default')"
        :value-color="card.valueColor"
      />
    </div>

    <InfraVmFilterSection
      :filtered-count="filteredData.length"
      :total-count="infraStore.virtualMachines.length"
      @apply="applyFilters"
      @refresh="handleRefresh"
    />

    <!-- Memory Resource Graphs — always all VMs, unaffected by detail panel -->
    <VMRamGraphs />

    <!-- datatableId: INF30002 -->
    <TfoDataTable
      :title="t('monitoring.infra.table.vmListTitle')"
      icon="carbon:list"
      :columns="columns"
      :data="filteredData"
      :loading="infraStore.loading"
      :scroll-x="1720"
      clickable
      show-count
      :count-label="t('monitoring.infra.table.vmsLabel')"
      searchable
      :search-placeholder="t('monitoring.infra.table.searchVms')"
      exportable
      export-filename="vm-ram-monitoring"
      @row-click="handleRowClick"
    />

    <InfraVMDetailsPanel
      v-model:show="showDetailPanel"
      :vm="detailVM"
      @view-logs="handleViewLogs"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/infra/ram.scss"></style>
