import type { AiContextDef } from "./types";

export const messagingContexts = [
  { contextType: "messaging-monitoring-nats-core", module: "messaging", label: "NATS Core Monitoring", icon: "mdi:chart-bell-curve", description: "Analyze NATS core server health: connection counts, subscription metrics, message throughput, route health, and slow consumers", enabled: true },
  { contextType: "messaging-monitoring-nats-jetstream", module: "messaging", label: "NATS JetStream Monitoring", icon: "mdi:water-pump", description: "Analyze NATS JetStream performance: stream health, consumer lag, ack/nack rates, storage utilization, and stalled consumers", enabled: true },
] as const satisfies readonly AiContextDef[];
