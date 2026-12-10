import type { AiContextDef } from "./types";

export const infraContexts = [
  { contextType: "agents", module: "infra", label: "Agents", icon: "mdi:server", description: "Analyze host and VM metrics", enabled: true, aliases: "agent monitoring host vm fleet" },
  { contextType: "infra-overview", module: "infra", label: "Infra Overview", icon: "mdi:monitor-multiple", description: "Overview of all infrastructure metrics", enabled: true },
  { contextType: "infra-cpu", module: "infra", label: "Infra CPU", icon: "mdi:cpu-64-bit", description: "Analyze CPU usage and performance", enabled: true },
  { contextType: "infra-memory", module: "infra", label: "Infra Memory", icon: "mdi:memory", description: "Analyze memory usage and allocation", enabled: true },
  { contextType: "infra-storage", module: "infra", label: "Infra Storage", icon: "mdi:harddisk", description: "Analyze storage usage and I/O", enabled: true },
  { contextType: "infra-network", module: "infra", label: "Infra Network", icon: "mdi:lan", description: "Analyze network traffic and latency", enabled: true },
  { contextType: "infra-host-map", module: "infra", label: "Host Map", icon: "mdi:map-marker-radius", description: "Analyze host fleet distribution, health, and regional grouping", enabled: true, aliases: "host map region topology fleet" },
] as const satisfies readonly AiContextDef[];
