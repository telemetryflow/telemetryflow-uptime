<script setup lang="ts">
// Host inventory datatable — the flat list backing the honeycomb Host Map.
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import type { DataTableColumns } from "naive-ui";
import { TfoDataTable, TfoBadge } from "@/platform";
import type { InfraVirtualMachine } from "@/types/agent";

interface Props {
  hosts: InfraVirtualMachine[];
  loading?: boolean;
  formatBytes: (b: number) => string;
}
const props = withDefaults(defineProps<Props>(), { loading: false });
const emit = defineEmits<{ "row-click": [id: string] }>();

const { t } = useI18n();

const STATUS_TYPE: Record<string, "success" | "warning" | "error" | "default"> = {
  running: "success",
  degraded: "warning",
  stopped: "error",
  terminated: "error",
  pending: "default",
};

function usageColor(pct: number): string {
  if (pct >= 85) return "#ef4444";
  if (pct >= 70) return "#f59e0b";
  return "#22c55e";
}

// Two-line resource-usage cell: colored `NN.N%` on top, absolute detail below
// (e.g. `2.69 GB / 9.77 GB`) so the row shows real capacity, not just percent.
function usageCell(pct: number, detail: string) {
  return h("div", { style: "display:flex;flex-direction:column;line-height:1.35" }, [
    h("span", { style: `color:${usageColor(pct)};font-weight:600` }, `${pct.toFixed(1)}%`),
    h("span", { style: "font-size:11px;opacity:0.6;font-family:monospace" }, detail),
  ]);
}

const columns = computed(() => [
  { title: t("monitoring.infra.hostMap.col.host.title"), subtitle: t("monitoring.infra.hostMap.col.host.subtitle"), key: "name", fixed: "left", width: 300,
    render: (row: InfraVirtualMachine) => h("div", { style: "display:flex;flex-direction:column" }, [
      h("span", { style: "font-weight:600" }, `${row.hostname || row.name} (${row.id.slice(0, 8)})`),
      h("span", { style: "font-size:11px;opacity:0.6;font-family:monospace" }, `id: ${row.id}`),
    ]),
  },
  { title: t("monitoring.infra.hostMap.col.status.title"), subtitle: t("monitoring.infra.hostMap.col.status.subtitle"), key: "status", width: 120,
    render: (row: InfraVirtualMachine) => h(TfoBadge, { variant: STATUS_TYPE[row.status] ?? "default" }, () => row.status),
  },
  { title: t("monitoring.infra.hostMap.col.provider.title"), subtitle: t("monitoring.infra.hostMap.col.provider.subtitle"), key: "provider", width: 150,
    render: (row: InfraVirtualMachine) => h("div", { style: "display:flex;flex-direction:column" }, [
      h("span", {}, row.provider || "—"),
      h("span", { style: "font-size:11px;opacity:0.6" }, row.region || "—"),
    ]),
  },
  { title: t("monitoring.infra.hostMap.col.cpu.title"), subtitle: t("monitoring.infra.hostMap.col.cpu.subtitle"), key: "cpu.usage", width: 120,
    render: (row: InfraVirtualMachine) =>
      usageCell(row.cpu?.usage ?? 0, `${row.cpu?.cores ?? "—"} vCPU`),
  },
  { title: t("monitoring.infra.hostMap.col.memory.title"), subtitle: t("monitoring.infra.hostMap.col.usageTotal"), key: "memory.usedPercent", width: 150,
    render: (row: InfraVirtualMachine) =>
      usageCell(
        row.memory?.usedPercent ?? 0,
        `${props.formatBytes(row.memory?.used ?? 0)} / ${props.formatBytes(row.memory?.total ?? 0)}`,
      ),
  },
  { title: t("monitoring.infra.hostMap.col.disk.title"), subtitle: t("monitoring.infra.hostMap.col.usageTotal"), key: "disk.usedPercent", width: 150,
    render: (row: InfraVirtualMachine) =>
      usageCell(
        row.disk?.usedPercent ?? 0,
        `${props.formatBytes(row.disk?.used ?? 0)} / ${props.formatBytes(row.disk?.total ?? 0)}`,
      ),
  },
  { title: t("monitoring.infra.hostMap.col.network.title"), subtitle: t("monitoring.infra.hostMap.col.network.subtitle"), key: "network.bytesIn", width: 170,
    render: (row: InfraVirtualMachine) => h("span", { style: "font-family:monospace;font-size:12px" },
      `${props.formatBytes(row.network?.bytesIn ?? 0)} / ${props.formatBytes(row.network?.bytesOut ?? 0)}`),
  },
] as unknown as DataTableColumns<InfraVirtualMachine>);
</script>

<template>
  <TfoDataTable
    :title="t('monitoring.infra.hostMap.inventoryTitle')"
    :subtitle="t('monitoring.infra.hostMap.inventorySubtitle')"
    icon="carbon:bare-metal-server"
    show-count
    :count-label="t('monitoring.infra.hostMap.hostsLabel')"
    searchable
    :search-placeholder="t('monitoring.infra.hostMap.filterHosts')"
    exportable
    export-filename="host-inventory"
    :columns="columns"
    :data="hosts"
    :loading="loading"
    :row-key="(row: InfraVirtualMachine) => row.id"
    :scroll-x="1160"
    clickable
    size="small"
    @row-click="(row: InfraVirtualMachine) => emit('row-click', row.id)"
  />
</template>
