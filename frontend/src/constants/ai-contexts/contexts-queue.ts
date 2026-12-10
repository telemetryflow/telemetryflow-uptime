import type { AiContextDef } from "./types";

export const queueContexts = [
  { contextType: "queueing-monitoring-inventory", module: "queue", label: "Queue Inventory", icon: "mdi:tray-full", description: "Analyze message queue fleet composition, health, and monitoring coverage across Kafka, Confluent, RabbitMQ, and NATS instances", enabled: true },
  { contextType: "queueing-monitoring-kafka", module: "queue", label: "Kafka Monitoring", icon: "mdi:email-multiple-outline", description: "Analyze Apache Kafka clusters: broker health, topic throughput, consumer group lag, partition distribution, and under-replicated partitions", enabled: true },
  { contextType: "queueing-monitoring-confluent-kafka", module: "queue", label: "Confluent Kafka Monitoring", icon: "mdi:email-multiple-outline", description: "Analyze Confluent Kafka platform: Connectors, Schema Registry, KSQL streams, Control Center metrics, and cluster health", enabled: true },
  // navIcon differs from the icon→i-mdi-* derivation (kept from the legacy getContextIcon map).
  { contextType: "queueing-monitoring-rabbitmq", module: "queue", label: "RabbitMQ Monitoring", icon: "mdi:rabbit", navIcon: "i-mdi-email-send-outline", description: "Analyze RabbitMQ brokers: queue depth, publish/consume rates, connections, channels, memory usage, and node health", enabled: true },
] as const satisfies readonly AiContextDef[];
