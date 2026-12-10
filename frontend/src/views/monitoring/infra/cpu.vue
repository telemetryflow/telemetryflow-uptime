<script setup lang="ts">
// VM CPU Monitoring — thin orchestrator (Agent Monitoring pattern):
// TfoPageHeader → TfoStatCard row → shared InfraVmFilterSection → VMCpuGraphs →
// TfoDataTable (built-in toolbar) → InfraVMDetailsPanel. All data/logic lives in
// the shared useInfraMetricData composable; columns via the shared builder.
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import { TfoPageHeader, TfoStatCard, TfoDataTable } from "@/platform";
import { InfraVMDetailsPanel, VMCpuGraphs, InfraVmFilterSection } from "./infra-components";
import { useInfraMetricData } from "./useInfraMetricData";
import { buildInfraColumns, type VMColumn } from "./infraVmColumns";
import {
  STAT_PANEL_ICONS,
  createStatPanelWithTrendAndTimeRange,
  type StatPanelConfig,
} from "@/utils";
import { formatPercent } from "@/utils/format";
import { getCpuStatus } from "@/utils/status";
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
  exportSlug: "vm-cpu-monitoring",
  statCards: ({ timeRange, runningVMs }) => {
    const vms = runningVMs.value;
    const usages = vms.map((vm) => vm.cpu.usage);
    const avg = usages.length ? usages.reduce((s, u) => s + u, 0) / usages.length : 0;
    const max = usages.length ? Math.max(...usages) : 0;
    const min = usages.length ? Math.min(...usages) : 0;
    const high = vms.filter((vm) => vm.cpu.usage > 80).length;
    const normal = vms.filter((vm) => vm.cpu.usage < 50).length;
    const s = (c: Partial<StatPanelConfig> & { title: string }, trend = false) =>
      createStatPanelWithTrendAndTimeRange({ size: "small", ...c } as StatPanelConfig, 0, timeRange.value, trend);
    return [
      s({ title: t("monitoring.infra.stat.runningVMs"), value: infraStore.metrics.runningVMs, icon: STAT_PANEL_ICONS.vm, color: "success" }),
      s({ title: t("monitoring.infra.stat.stoppedVMs"), value: infraStore.metrics.stoppedVMs, icon: STAT_PANEL_ICONS.warning, color: "error" }),
      s({ title: t("monitoring.infra.stat.totalCpuCores"), value: infraStore.metrics.totalCPU, unit: "cores", icon: STAT_PANEL_ICONS.cpu, color: "primary" }),
      s({ title: t("monitoring.infra.stat.avgCpuUsage"), value: avg.toFixed(1), unit: "%", icon: STAT_PANEL_ICONS.chart, color: "purple" }, true),
      s({ title: t("monitoring.infra.stat.maxCpuUsage"), value: max.toFixed(1), unit: "%", icon: STAT_PANEL_ICONS.cpu, color: "warning" }, true),
      s({ title: t("monitoring.infra.stat.minCpuUsage"), value: min.toFixed(1), unit: "%", icon: STAT_PANEL_ICONS.cpu, color: "success" }, true),
      s({ title: t("monitoring.infra.stat.highCpuVms"), value: high, unit: "vms", icon: STAT_PANEL_ICONS.warning, color: "error" }, true),
      s({ title: t("monitoring.infra.stat.normalCpuVms"), value: normal, unit: "vms", icon: STAT_PANEL_ICONS.cpu, color: "success" }),
    ];
  },
});

const metricColumns = computed<VMColumn[]>(() => [
  { title: t("monitoring.infra.table.cpu.title"), subtitle: t("monitoring.infra.table.cpu.vcpuCount"), key: "cpu", width: 120, align: "center", sorter: (a, b) => a.cpu.cores - b.cpu.cores, render: (row) => `${row.cpu.cores} cores` },
  {
    title: t("monitoring.infra.table.cpuUsage.title"), subtitle: t("monitoring.infra.table.usedTotal"), key: "cpu.usage", width: 160, align: "center",
    sorter: (a, b) => a.cpu.usage * a.cpu.cores - b.cpu.usage * b.cpu.cores,
    render: (row) => {
      const vCPU = Math.ceil(((row.cpu.usage * row.cpu.cores) / 100) * 100) / 100;
      return `${vCPU} / ${row.cpu.cores} cores`;
    },
  },
  {
    title: t("monitoring.infra.table.cpuUtilization.title"), subtitle: t("monitoring.infra.table.currentUtilization"), key: "cpu.utilization", width: 150, align: "center",
    sorter: (a, b) => a.cpu.usage - b.cpu.usage,
    render: (row) => {
      const colorMap: Record<string, string> = { success: "#22c55e", warning: "#f59e0b", error: "#ef4444" };
      const color = colorMap[getCpuStatus(row.cpu.usage)] ?? "#6b7280";
      return h("span", { style: { padding: "2px 8px", borderRadius: "4px", fontSize: "0.75rem", fontWeight: 600, background: `${color}20`, color } }, formatPercent(row.cpu.usage));
    },
  },
]);

const columns = computed(() => buildInfraColumns(metricColumns.value, (row: InfraVirtualMachine) => handleRowClick(row)));
</script>

<template>
  <div class="k8s-page">
    <TfoPageHeader
      :title="t('monitoring.infra.cpu.title')"
      :subtitle="t('monitoring.infra.cpu.subtitle')"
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

    <!-- CPU Resource Graphs — always all VMs, unaffected by detail panel -->
    <VMCpuGraphs />

    <!-- datatableId: INF30001 -->
    <TfoDataTable
      :title="t('monitoring.infra.table.vmListTitle')"
      icon="carbon:list"
      :columns="columns"
      :data="filteredData"
      :loading="infraStore.loading"
      :scroll-x="1690"
      clickable
      show-count
      :count-label="t('monitoring.infra.table.vmsLabel')"
      searchable
      :search-placeholder="t('monitoring.infra.table.searchVms')"
      exportable
      export-filename="vm-cpu-monitoring"
      @row-click="handleRowClick"
    />

    <InfraVMDetailsPanel
      v-model:show="showDetailPanel"
      :vm="detailVM"
      @view-logs="handleViewLogs"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/infra/cpu.scss"></style>
