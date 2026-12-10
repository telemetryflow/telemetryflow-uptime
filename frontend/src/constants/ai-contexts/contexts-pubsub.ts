import type { AiContextDef } from "./types";

// enabled: false — no backend collector / data source yet, and no route maps to
// these (picker-only). Marked disabled so the picker never offers a context the
// API would reject. Re-enable here once a backend collector exists.
export const pubsubContexts = [
  { contextType: "pubsub-monitoring-redis", module: "pubsub", label: "Redis Pub/Sub Monitoring", icon: "mdi:bullhorn-variant", description: "Analyze Redis Pub/Sub channels: subscriber counts, message throughput, dead channels, and connection patterns", enabled: false },
  { contextType: "pubsub-monitoring-mqtt", module: "pubsub", label: "MQTT Monitoring", icon: "mdi:access-point", description: "Analyze MQTT broker health: connection counts, topic subscriptions, QoS distribution, session persistence, and message rates", enabled: false },
  { contextType: "pubsub-monitoring-google", module: "pubsub", label: "Google Pub/Sub Monitoring", icon: "mdi:google-cloud", description: "Analyze Google Cloud Pub/Sub: subscription lag, topic message volume, DLQ rates, acknowledgment latency, and delivery health", enabled: false },
] as const satisfies readonly AiContextDef[];
