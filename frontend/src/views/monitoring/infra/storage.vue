<script setup lang="ts">
// VM Storage Monitoring — thin orchestrator (Agent Monitoring pattern):
// TfoPageHeader → TfoStatCard row → shared InfraVmFilterSection → VMStorageGraphs →
// TfoDataTable (built-in toolbar) → InfraVMDetailsPanel. All data/logic lives in
// the shared useInfraMetricData composable; columns via the shared builder.
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import { TfoPageHeader, TfoStatCard, TfoDataTable } from "@/platform";
import { InfraVMDetailsPanel, VMStorageGraphs, InfraVmFilterSection } from "./infra-components";
import { useInfraMetricData } from "./useInfraMetricData";
import { buildInfraColumns, type VMColumn } from "./infraVmColumns";
import {
  STAT_PANEL_ICONS,
  createStatPanelWithTrendAndTimeRange,
  type StatPanelConfig,
} from "@/utils";
import { formatBytes } from "@/utils/format";
import type { InfraVirtualMachine } from "@/types/agent";

const { t } = useI18n();

function getStorageStatus(usage: number): "success" | "warning" | "error" {
  if (usage > 80) return "error";
  if (usage > 60) return "warning";
  return "success";
}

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
  exportSlug: "vm-storage-monitoring",
  statCards: ({ timeRange, runningVMs }) => {
    const vms = runningVMs.value;
    const usages = vms.map((vm) => vm.disk.usedPercent);
    const maxUsage = usages.length ? Math.max(...usages) : 0;
    const high = vms.filter((vm) => vm.disk.usedPercent > 80).length;
    const normal = vms.filter((vm) => vm.disk.usedPercent < 50).length;
    const totalDisk = infraStore.metrics.totalDisk;
    const usedDisk = infraStore.metrics.usedDisk;
    const diskUtilization = totalDisk === 0 ? 0 : (usedDisk / totalDisk) * 100;
    const s = (c: Partial<StatPanelConfig> & { title: string }, trend = false) =>
      createStatPanelWithTrendAndTimeRange({ size: "small", ...c } as StatPanelConfig, 0, timeRange.value, trend);
    return [
      s({ title: t("monitoring.infra.stat.runningVMs"), value: infraStore.metrics.runningVMs, icon: STAT_PANEL_ICONS.vm, color: "success" }),
      s({ title: t("monitoring.infra.stat.stoppedVMs"), value: infraStore.metrics.stoppedVMs, icon: STAT_PANEL_ICONS.warning, color: "error" }),
      s({ title: t("monitoring.infra.stat.totalStorage"), value: formatBytes(totalDisk), unit: "bytes", icon: STAT_PANEL_ICONS.storage, color: "primary" }),
      s({ title: t("monitoring.infra.stat.usedStorage"), value: formatBytes(usedDisk), unit: "bytes", icon: "carbon:data-check", color: "purple" }, true),
      s({ title: t("monitoring.infra.stat.diskUtilization"), value: diskUtilization.toFixed(1), unit: "%", icon: STAT_PANEL_ICONS.chart, color: "error" }, true),
      s({ title: t("monitoring.infra.stat.maxStorageUsage"), value: maxUsage.toFixed(1), unit: "%", icon: STAT_PANEL_ICONS.storage, color: "warning" }, true),
      s({ title: t("monitoring.infra.stat.highStorageVms"), value: high, unit: "vms", icon: STAT_PANEL_ICONS.warning, color: "error" }, true),
      s({ title: t("monitoring.infra.stat.normalStorageVms"), value: normal, unit: "vms", icon: STAT_PANEL_ICONS.storage, color: "success" }),
    ];
  },
});

const metricColumns = computed<VMColumn[]>(() => [
  {
    title: t("monitoring.infra.table.storage.title"), subtitle: t("monitoring.infra.table.totalCapacity"), key: "disk", width: 120, align: "center",
    sorter: (a, b) => a.disk.total - b.disk.total,
    render: (row) => formatBytes(row.disk.total),
  },
  {
    title: t("monitoring.infra.table.strgUsage.title"), subtitle: t("monitoring.infra.table.usedTotal"), key: "disk.usage", width: 180, align: "center",
    sorter: (a, b) => a.disk.used - b.disk.used,
    render: (row) => `${formatBytes(row.disk.used)} / ${formatBytes(row.disk.total)}`,
  },
  {
    title: t("monitoring.infra.table.strgUtilization.title"), subtitle: t("monitoring.infra.table.currentUtilization"), key: "disk.utilization", width: 170, align: "center",
    sorter: (a, b) => a.disk.usedPercent - b.disk.usedPercent,
    render: (row) => {
      const status = getStorageStatus(row.disk.usedPercent);
      const colorMap: Record<string, string> = { success: "#22c55e", warning: "#f59e0b", error: "#ef4444" };
      const color = colorMap[status] ?? "#6b7280";
      return h("span", { style: { padding: "2px 8px", borderRadius: "4px", fontSize: "0.75rem", fontWeight: 600, background: `${color}20`, color } }, `${row.disk.usedPercent.toFixed(1)}%`);
    },
  },
]);

const columns = computed(() => buildInfraColumns(metricColumns.value, (row: InfraVirtualMachine) => handleRowClick(row)));
</script>

<template>
  <div class="k8s-page">
    <TfoPageHeader
      :title="t('monitoring.infra.storage.title')"
      :subtitle="t('monitoring.infra.storage.subtitle')"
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

    <!-- Storage Resource Graphs — always all VMs, unaffected by detail panel -->
    <VMStorageGraphs />

    <!-- datatableId: INF30003 -->
    <TfoDataTable
      :title="t('monitoring.infra.table.vmListTitle')"
      icon="carbon:list"
      :columns="columns"
      :data="filteredData"
      :loading="infraStore.loading"
      :scroll-x="1730"
      clickable
      show-count
      :count-label="t('monitoring.infra.table.vmsLabel')"
      searchable
      :search-placeholder="t('monitoring.infra.table.searchVms')"
      exportable
      export-filename="vm-storage-monitoring"
      @row-click="handleRowClick"
    />

    <InfraVMDetailsPanel
      v-model:show="showDetailPanel"
      :vm="detailVM"
      @view-logs="handleViewLogs"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/infra/storage.scss"></style>
