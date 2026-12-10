import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { storeToRefs } from "pinia";
import { useAgentStore } from "@/store";
import type { HexHost, HexHostBar, HexHostMeta, HexHostMetric } from "@/platform";
import type { AgentInfo } from "@/types/agent";

export type AgentMapMetric = "cpu" | "memory" | "disk";

function formatBytes(bytes: number): string {
  if (!bytes || bytes < 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB", "PB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}

function formatUptime(seconds: number): string {
  if (!seconds || seconds < 0) return "—";
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

// Agents and VMs share the same honeycomb Host Map, so this mirrors
// useHostMapData but sources the shared agent store. The region box + hex map
// drive the SAME store region filter the filter-section dropdown uses, so the
// two stay in sync.
export function useAgentMapData() {
  const { t } = useI18n();
  const agentStore = useAgentStore();
  const { agents, filteredAgents } = storeToRefs(agentStore);

  const metricLabels = computed<Record<AgentMapMetric, string>>(() => ({
    cpu: t("monitoring.agent.map.metric.cpu"),
    memory: t("monitoring.agent.map.metric.memory"),
    disk: t("monitoring.agent.map.metric.disk"),
  }));

  const metric = ref<AgentMapMetric>("cpu");
  const metricLabel = computed(() => metricLabels.value[metric.value]);

  // Worst (max) disk usage across the agent's mounted disks.
  function diskPercent(a: AgentInfo): number {
    const disks = a.metrics?.disk ?? [];
    return disks.reduce((max, d) => Math.max(max, d.usedPercent ?? 0), 0);
  }

  function metricValue(a: AgentInfo, m: AgentMapMetric): number {
    switch (m) {
      case "cpu": return a.metrics?.cpu?.usage ?? 0;
      case "memory": return a.metrics?.memory?.usedPercent ?? 0;
      case "disk": return diskPercent(a);
    }
  }

  // Agent status → hex ring status.
  function mapStatus(status: string): HexHost["status"] {
    switch (status) {
      case "online":
      case "healthy": return "healthy";
      case "warning": return "degraded";
      case "offline":
      case "unhealthy": return "down";
      default: return "unknown";
    }
  }

  function statusColor(status: string): string {
    switch (status) {
      case "online":
      case "healthy": return "#22c55e";
      case "warning": return "#f59e0b";
      case "offline":
      case "unhealthy": return "#ef4444";
      default: return "#94a3b8";
    }
  }

  const hexHosts = computed<HexHost[]>(() =>
    filteredAgents.value.map((a) => {
      const region = a.host?.region ?? "";
      const subtitle = [a.host?.provider, region].filter(Boolean).join(" · ");
      const cpu = a.metrics?.cpu?.usage ?? 0;
      const mem = a.metrics?.memory?.usedPercent ?? 0;
      const disk = diskPercent(a);
      const metrics: HexHostMetric[] = [
        { label: t("monitoring.agent.map.metric.cpu"), value: `${cpu.toFixed(0)}%` },
        { label: t("monitoring.agent.map.metric.memory"), value: `${mem.toFixed(0)}%` },
        { label: t("monitoring.agent.map.metric.disk"), value: `${disk.toFixed(0)}%` },
        { label: t("monitoring.agent.map.metric.status"), value: a.status, color: statusColor(a.status) },
      ];

      // Rich tooltip bars (selected metric highlighted in-component).
      const bars: HexHostBar[] = [
        { label: t("monitoring.agent.map.metric.cpu"), percent: cpu, value: `${cpu.toFixed(0)}%` },
        { label: t("monitoring.agent.map.metric.memory"), percent: mem, value: `${mem.toFixed(0)}%` },
        { label: t("monitoring.agent.map.metric.disk"), percent: disk, value: `${disk.toFixed(0)}%` },
      ];

      // Aggregate network across all interfaces.
      const nets = a.metrics?.network ?? [];
      const bytesRecv = nets.reduce((s, n) => s + (n.bytesRecv ?? 0), 0);
      const bytesSent = nets.reduce((s, n) => s + (n.bytesSent ?? 0), 0);
      const os = a.systemInfo?.os || a.systemInfo?.platform;
      const meta: HexHostMeta[] = [
        { label: t("monitoring.agent.map.metric.networkIo"), value: `▲ ${formatBytes(bytesRecv)}   ▼ ${formatBytes(bytesSent)}`, icon: "carbon:data-share" },
        ...(os ? [{ label: t("common.os"), value: os, icon: "carbon:application" }] : []),
        ...(a.systemInfo?.uptime ? [{ label: t("common.uptime"), value: formatUptime(a.systemInfo.uptime), icon: "carbon:time" }] : []),
        ...(a.systemInfo?.hostId ? [{ label: t("common.hostId"), value: a.systemInfo.hostId, icon: "carbon:fingerprint-recognition" }] : []),
        ...(a.systemInfo?.procs ? [{ label: t("common.processes"), value: String(a.systemInfo.procs), icon: "carbon:list-numbered" }] : []),
      ];

      return {
        id: a.id,
        name: a.name || a.systemInfo?.hostname || a.id.slice(0, 8),
        status: mapStatus(a.status),
        value: metricValue(a, metric.value),
        group: region || t("monitoring.agent.map.regionUnknown"),
        subtitle,
        statusLabel: a.status,
        bars,
        meta,
        metrics,
      };
    }),
  );

  // Region density grid built from ALL agents (not region-filtered) so every box
  // stays visible after one is selected.
  const regionGroups = computed(() => {
    const map = new Map<string, { region: string; hosts: AgentInfo[] }>();
    for (const a of agents.value) {
      const region = a.host?.region || t("monitoring.agent.map.regionUnknown");
      const existing = map.get(region);
      if (existing) existing.hosts.push(a);
      else map.set(region, { region, hosts: [a] });
    }
    return [...map.values()].sort((x, y) => y.hosts.length - x.hosts.length);
  });

  // Single-region highlight for the box grid (mirrors Host Map UX). The filter
  // section's Region dropdown still supports multi-select independently.
  const selectedRegion = computed<string | null>(() =>
    agentStore.selectedRegion.length === 1 ? agentStore.selectedRegion[0] : null,
  );

  function toggleRegion(region: string) {
    agentStore.setRegion(
      agentStore.selectedRegion.length === 1 && agentStore.selectedRegion[0] === region
        ? []
        : [region],
    );
  }

  function clearRegion() {
    agentStore.setRegion([]);
  }

  return {
    metric,
    metricLabel,
    hexHosts,
    regionGroups,
    selectedRegion,
    toggleRegion,
    clearRegion,
  };
}
