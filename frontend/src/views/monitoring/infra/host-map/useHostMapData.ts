import { computed, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import { storeToRefs } from "pinia";
import { useInfraStore } from "@/store";
import type { HexHost, HexHostBar, HexHostMeta, HexHostMetric } from "@/platform";
import type { InfraVirtualMachine } from "@/types/agent";

export type HostMapMetric = "cpu" | "memory" | "disk";

function formatBytes(bytes: number): string {
  if (!bytes || bytes < 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB", "PB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}

// Human uptime from seconds, e.g. 1234567 → "14d 6h".
function formatUptime(seconds: number): string {
  if (!seconds || seconds < 0) return "—";
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function mapStatus(status: string): HexHost["status"] {
  switch (status) {
    case "running": return "healthy";
    case "degraded": return "degraded";
    case "stopped":
    case "terminated": return "down";
    default: return "unknown";
  }
}

// Status value color for the tooltip: running=green, degraded=amber,
// stopped/terminated=red, anything else (unknown/unreachable)=grey.
function statusColor(status: string): string {
  switch (status) {
    case "running": return "#22c55e";
    case "degraded": return "#f59e0b";
    case "stopped":
    case "terminated": return "#ef4444";
    default: return "#94a3b8";
  }
}

function metricValue(vm: InfraVirtualMachine, metric: HostMapMetric): number {
  switch (metric) {
    case "cpu": return vm.cpu?.usage ?? 0;
    case "memory": return vm.memory?.usedPercent ?? 0;
    case "disk": return vm.disk?.usedPercent ?? 0;
  }
}

/**
 * Data layer for the Datadog-style Host Map page: exposes the VM inventory as
 * honeycomb hex hosts (recolored by the selected metric) plus the flat table rows.
 */
export function useHostMapData() {
  const { t } = useI18n();
  const infraStore = useInfraStore();
  const { filteredVMs, virtualMachines, loading } = storeToRefs(infraStore);

  const metricLabels = computed<Record<HostMapMetric, string>>(() => ({
    cpu: t("monitoring.infra.metric.cpu"),
    memory: t("monitoring.infra.metric.memory"),
    disk: t("monitoring.infra.metric.disk"),
  }));

  const metric = ref<HostMapMetric>("cpu");
  const metricLabel = computed(() => metricLabels.value[metric.value]);

  // Region filter — single source of truth is the shared infra store's region
  // dropdown (string[]). Clicking a region box drives the SAME store filter, so
  // the InfraVmFilterSection "Region" dropdown reflects the clicked box (and
  // vice-versa). filteredVMs is already region-filtered by the store.
  const selectedRegion = computed<string | null>(
    () => infraStore.selectedRegion[0] ?? null,
  );
  const regionFilteredVMs = computed(() => filteredVMs.value);

  const hexHosts = computed<HexHost[]>(() =>
    regionFilteredVMs.value.map((vm) => {
      const isK8s = vm.k8s?.isK8sNode === true;
      const subtitle = isK8s
        ? [t("monitoring.infra.filter.roleK8sNode"), vm.k8s?.clusterName, vm.region].filter(Boolean).join(" · ")
        : [vm.provider, vm.region].filter(Boolean).join(" · ");
      const metrics: HexHostMetric[] = [
        { label: t("monitoring.infra.metric.cpu"), value: `${(vm.cpu?.usage ?? 0).toFixed(0)}%` },
        { label: t("monitoring.infra.metric.memory"), value: `${(vm.memory?.usedPercent ?? 0).toFixed(0)}%` },
        { label: t("monitoring.infra.metric.disk"), value: `${(vm.disk?.usedPercent ?? 0).toFixed(0)}%` },
        {
          label: t("monitoring.infra.metric.networkIo"),
          value: `${formatBytes(vm.network?.bytesIn ?? 0)} / ${formatBytes(vm.network?.bytesOut ?? 0)}`,
        },
      ];
      if (isK8s) {
        metrics.push({
          label: t("monitoring.infra.metric.pods"),
          value: `${vm.k8s?.podsRunning ?? 0} / ${vm.k8s?.podsCapacity ?? 0}`,
        });
      }
      metrics.push({ label: t("monitoring.infra.metric.status"), value: vm.status, color: statusColor(vm.status) });

      // Rich tooltip: per-resource bars (selected metric highlighted in-component).
      const bars: HexHostBar[] = [
        { label: t("monitoring.infra.metric.cpu"), percent: vm.cpu?.usage ?? 0, value: `${(vm.cpu?.usage ?? 0).toFixed(0)}%` },
        { label: t("monitoring.infra.metric.memory"), percent: vm.memory?.usedPercent ?? 0, value: `${(vm.memory?.usedPercent ?? 0).toFixed(0)}%` },
        { label: t("monitoring.infra.metric.disk"), percent: vm.disk?.usedPercent ?? 0, value: `${(vm.disk?.usedPercent ?? 0).toFixed(0)}%` },
      ];

      // Host metadata rows (only those with a real value).
      const ip = vm.privateIp || vm.publicIp;
      const meta: HexHostMeta[] = [
        {
          label: t("monitoring.infra.metric.networkIo"),
          value: `▲ ${formatBytes(vm.network?.bytesIn ?? 0)}   ▼ ${formatBytes(vm.network?.bytesOut ?? 0)}`,
          icon: "carbon:data-share",
        },
        ...(isK8s && vm.k8s?.podsCapacity
          ? [{ label: t("monitoring.infra.metric.pods"), value: `${vm.k8s?.podsRunning ?? 0} / ${vm.k8s?.podsCapacity ?? 0}`, icon: "carbon:cube" }]
          : []),
        ...(vm.instanceType ? [{ label: t("common.instanceType"), value: vm.instanceType, icon: "carbon:virtual-machine" }] : []),
        ...(vm.os ? [{ label: t("common.os"), value: vm.os, icon: "carbon:application" }] : []),
        ...(ip ? [{ label: t("common.ipAddress"), value: ip, icon: "carbon:network-3" }] : []),
        ...(vm.uptime ? [{ label: t("common.uptime"), value: formatUptime(vm.uptime), icon: "carbon:time" }] : []),
      ];

      return {
        id: vm.id,
        name: vm.name || vm.hostname || vm.id.slice(0, 8),
        status: mapStatus(vm.status),
        value: metricValue(vm, metric.value),
        group: vm.region || t("monitoring.infra.hostMap.regionUnknown"),
        subtitle,
        statusLabel: vm.status,
        bars,
        meta,
        metrics,
      };
    }),
  );

  const totalHosts = computed(() => filteredVMs.value.length);
  const healthyHosts = computed(
    () => filteredVMs.value.filter((vm) => vm.status === "running").length,
  );
  const criticalHosts = computed(
    () => filteredVMs.value.filter((vm) => metricValue(vm, metric.value) >= 85).length,
  );
  const degradedHosts = computed(
    () => filteredVMs.value.filter((vm) => vm.status === "degraded").length,
  );

  // ── Region grouping ──────────────────────────────────────────────────────
  // Groups hosts by their `region` field so the UI can render a density grid
  // (one box per region) and let the user filter the hex map by clicking one.

  // Region density grid is built from the full inventory (NOT region-filtered)
  // so every region box stays visible after one is selected — selecting a box
  // filters the hex map + table, it must not make the other boxes disappear.
  const regionGroups = computed(() => {
    const map = new Map<string, { region: string; hosts: InfraVirtualMachine[] }>();
    for (const vm of virtualMachines.value) {
      const region = vm.region || t("monitoring.infra.hostMap.regionUnknown");
      const existing = map.get(region);
      if (existing) {
        existing.hosts.push(vm);
      } else {
        map.set(region, { region, hosts: [vm] });
      }
    }
    return [...map.values()].sort((a, b) => b.hosts.length - a.hosts.length);
  });

  // Clicking a region box === selecting that value in the shared Region
  // dropdown. Toggling the active region off clears the store filter.
  function toggleRegion(region: string) {
    infraStore.setRegion(
      infraStore.selectedRegion[0] === region ? [] : [region],
    );
  }

  function clearRegion() {
    infraStore.setRegion([]);
  }

  // Right-panel detail state — a hex/row click selects the VM in the store and
  // opens the shared InfraVMDetailsPanel (same panel the other infra pages use).
  const showDetailPanel = ref(false);
  const detailVM = computed(() => infraStore.selectedVM);

  function selectHost(id: string) {
    infraStore.selectVM(id);
    if (infraStore.selectedVM) showDetailPanel.value = true;
  }

  onMounted(() => {
    if (filteredVMs.value.length === 0) infraStore.fetchVirtualMachines();
  });

  return {
    loading,
    metric,
    metricLabel,
    hexHosts,
    hosts: regionFilteredVMs,
    totalHosts,
    healthyHosts,
    criticalHosts,
    degradedHosts,
    regionGroups,
    selectedRegion,
    toggleRegion,
    clearRegion,
    formatBytes,
    selectHost,
    showDetailPanel,
    detailVM,
  };
}
