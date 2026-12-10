<script setup lang="ts">
// VM Network Monitoring — thin orchestrator (Agent Monitoring pattern):
// TfoPageHeader → TfoStatCard row → shared InfraVmFilterSection → VMNetworkGraphs →
// TfoDataTable (built-in toolbar) → InfraVMDetailsPanel. All data/logic lives in
// the shared useInfraMetricData composable; columns via the shared builder.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoPageHeader, TfoStatCard, TfoDataTable } from "@/platform";
import { InfraVMDetailsPanel, VMNetworkGraphs, InfraVmFilterSection } from "./infra-components";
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
  exportSlug: "vm-network-monitoring",
  statCards: ({ timeRange, runningVMs }) => {
    const vms = runningVMs.value;
    const totalBytesIn = vms.reduce((s, vm) => s + vm.network.bytesIn, 0);
    const totalBytesOut = vms.reduce((s, vm) => s + vm.network.bytesOut, 0);
    const avgBytesIn = vms.length ? totalBytesIn / vms.length : 0;
    const avgBytesOut = vms.length ? totalBytesOut / vms.length : 0;
    const highTraffic = vms.filter(
      (vm) => vm.network.bytesIn + vm.network.bytesOut > 1_000_000_000,
    ).length;
    const s = (c: Partial<StatPanelConfig> & { title: string }, trend = false) =>
      createStatPanelWithTrendAndTimeRange({ size: "small", ...c } as StatPanelConfig, 0, timeRange.value, trend);
    return [
      s({ title: t("monitoring.infra.stat.runningVMs"), value: infraStore.metrics.runningVMs, icon: STAT_PANEL_ICONS.vm, color: "success" }),
      s({ title: t("monitoring.infra.stat.stoppedVMs"), value: infraStore.metrics.stoppedVMs, icon: STAT_PANEL_ICONS.warning, color: "error" }),
      s({ title: t("monitoring.infra.stat.totalBytesIn"), value: formatBytes(totalBytesIn), unit: "bytes", icon: "carbon:download", color: "primary" }),
      s({ title: t("monitoring.infra.stat.totalBytesOut"), value: formatBytes(totalBytesOut), unit: "bytes", icon: "carbon:upload", color: "purple" }),
      s({ title: t("monitoring.infra.stat.totalTraffic"), value: formatBytes(totalBytesIn + totalBytesOut), unit: "bytes", icon: STAT_PANEL_ICONS.network, color: "error" }),
      s({ title: t("monitoring.infra.stat.avgBytesIn"), value: formatBytes(avgBytesIn), unit: "bytes", icon: "carbon:chart-average", color: "warning" }, true),
      s({ title: t("monitoring.infra.stat.avgBytesOut"), value: formatBytes(avgBytesOut), unit: "bytes", icon: "carbon:chart-average", color: "success" }, true),
      s({ title: t("monitoring.infra.stat.highTrafficVms"), value: highTraffic, unit: "vms", icon: STAT_PANEL_ICONS.network, color: "warning" }, true),
    ];
  },
});

const metricColumns = computed<VMColumn[]>(() => [
  {
    title: t("monitoring.infra.table.bytesIn.title"), subtitle: t("monitoring.infra.table.bytesIn.subtitle"), key: "bytesIn", width: 140, align: "center",
    sorter: (a, b) => a.network.bytesIn - b.network.bytesIn,
    render: (row) => formatBytes(row.network.bytesIn),
  },
  {
    title: t("monitoring.infra.table.bytesOut.title"), subtitle: t("monitoring.infra.table.bytesOut.subtitle"), key: "bytesOut", width: 140, align: "center",
    sorter: (a, b) => a.network.bytesOut - b.network.bytesOut,
    render: (row) => formatBytes(row.network.bytesOut),
  },
  {
    title: t("monitoring.infra.table.totalTraffic.title"), subtitle: t("monitoring.infra.table.totalTraffic.subtitle"), key: "totalTraffic", width: 140, align: "center",
    sorter: (a, b) =>
      a.network.bytesIn + a.network.bytesOut - (b.network.bytesIn + b.network.bytesOut),
    render: (row) => formatBytes(row.network.bytesIn + row.network.bytesOut),
  },
]);

const columns = computed(() => buildInfraColumns(metricColumns.value, (row: InfraVirtualMachine) => handleRowClick(row)));
</script>

<template>
  <div class="k8s-page">
    <TfoPageHeader
      :title="t('monitoring.infra.network.title')"
      :subtitle="t('monitoring.infra.network.subtitle')"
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

    <!-- Network Resource Graphs — always all VMs, unaffected by detail panel -->
    <VMNetworkGraphs />

    <!-- datatableId: INF30004 -->
    <TfoDataTable
      :title="t('monitoring.infra.table.vmListTitle')"
      icon="carbon:list"
      :columns="columns"
      :data="filteredData"
      :loading="infraStore.loading"
      :scroll-x="1680"
      clickable
      show-count
      :count-label="t('monitoring.infra.table.vmsLabel')"
      searchable
      :search-placeholder="t('monitoring.infra.table.searchVms')"
      exportable
      export-filename="vm-network-monitoring"
      @row-click="handleRowClick"
    />

    <InfraVMDetailsPanel
      v-model:show="showDetailPanel"
      :vm="detailVM"
      @view-logs="handleViewLogs"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/infra/network.scss"></style>
