import type { AiContextDef } from "./types";

export const networkContexts = [
  { contextType: "network-map", module: "network", label: "Network Map", icon: "mdi:network", description: "Analyze network topology", enabled: true, aliases: "network topology map" },
  { contextType: "net-inventory", module: "network", label: "Network Inventory", icon: "mdi:router-network", description: "Analyze network device inventory, health, and monitoring coverage", enabled: true },
  { contextType: "network-overview", module: "network", label: "Network Overview", icon: "mdi:lan", description: "Analyze overall network health, availability, and top talkers", enabled: true },
  { contextType: "network-infrastructure", module: "network", label: "Network Infrastructure", icon: "mdi:server-network", description: "Analyze network infrastructure topology and device roles", enabled: true },
  { contextType: "network-devices", module: "network", label: "Network Devices", icon: "mdi:router", description: "Analyze individual network device health, interfaces, and metrics", enabled: true },
  { contextType: "network-discovery", module: "network", label: "Network Discovery", icon: "mdi:radar", description: "Analyze device discovery results and unmonitored assets", enabled: true },
  { contextType: "network-sla", module: "network", label: "Network SLA", icon: "mdi:file-chart-outline", description: "Analyze network SLA compliance, latency, and availability reports", enabled: true },
  { contextType: "network-snmp-traps", module: "network", label: "SNMP Traps", icon: "mdi:bell-alert-outline", description: "Analyze SNMP trap volume, severity, and noisy sources", enabled: true, aliases: "snmp trap fault" },
  { contextType: "network-firewall", module: "network", label: "Network Firewall", icon: "mdi:security-network", description: "Analyze firewall health, throughput, and blocked traffic", enabled: true },
  { contextType: "network-firewall-threats", module: "network", label: "Firewall Threat Feed", icon: "mdi:shield-alert", description: "Analyze firewall threat feed hits, indicators, and blocked attacks", enabled: true },
  { contextType: "network-firewall-rules", module: "network", label: "Firewall Rule Analytics", icon: "mdi:shield-search", description: "Analyze firewall rule usage, shadowed rules, and hit counts", enabled: true },
  { contextType: "network-traffic", module: "network", label: "Network Traffic Analysis", icon: "mdi:transit-connection", description: "Analyze network traffic flows, protocols, and bandwidth usage", enabled: true },
  { contextType: "network-topology", module: "network", label: "Network Topology", icon: "mdi:graph-outline", description: "Analyze the network topology graph: nodes, links, redundancy, and connectivity gaps", enabled: true, aliases: "network topology graph node link redundancy connectivity" },
] as const satisfies readonly AiContextDef[];
