import type { AiContextDef } from "./types";

export const serviceMapContexts = [
  { contextType: "service-map", module: "service-map", label: "Service Map", icon: "mdi:sitemap", description: "Analyze service dependencies", enabled: true },
  { contextType: "service-map-applications", module: "service-map", label: "Service Map Applications", icon: "mdi:application-cog-outline", description: "Analyze Kubernetes applications with real per-pod CPU/memory/disk/network usage", enabled: true, aliases: "applications apps kubernetes pods cpu memory disk network use resource service map" },
  { contextType: "service-map-http", module: "service-map", label: "HTTP Service Map", icon: "mdi:api", description: "Analyze HTTP service dependencies, upstream calls, and RED signals", enabled: true, aliases: "http service map dependencies upstream downstream red rate errors duration protocol" },
  { contextType: "service-intelligence", module: "service-map", label: "Service Intelligence", icon: "carbon:chart-relationship", description: "Cross-pillar correlation for a service: topology, RED traces, USE pod metrics, and logs", enabled: true, aliases: "sin service intelligence correlation cross-pillar red use topology traces logs metrics" },
  { contextType: "service-dependency-graph", module: "service-map", label: "Service Dependency Graph", icon: "mdi:graph-outline", description: "Analyze service dependency graph, upstream/downstream calls, and bottlenecks", enabled: true, aliases: "apm dependency graph service map upstream downstream" },
  { contextType: "traces-red-monitor", module: "service-map", label: "RED Monitor", icon: "mdi:speedometer", description: "Analyze Rate, Errors, and Duration (RED) metrics per service and endpoint", enabled: true, aliases: "red rate errors duration apm sre golden signals" },
] as const satisfies readonly AiContextDef[];
