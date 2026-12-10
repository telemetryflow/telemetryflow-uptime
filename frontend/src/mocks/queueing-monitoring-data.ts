/**
 * Hyper-Realistic Mock Data — Queueing Monitoring
 * 
 * Kafka, Confluent Kafka, RabbitMQ with realistic broker/consumer/topic metrics.
 */

import { generateMetricSeries, type MockMetricPoint } from "./db-monitoring-data";

export interface MockQueueInstance {
  id: string;
  name: string;
  displayName: string;
  type: "kafka" | "confluent-kafka" | "rabbitmq" | "nats-core" | "nats-jetstream";
  host: string;
  port: number;
  version: string;
  status: "healthy" | "degraded" | "unreachable";
  brokerCount?: number;
  replicationFactor?: number;
  lastSeenAt: string;
  tags: Record<string, string>;
}

export const MOCK_QUEUE_INSTANCES: MockQueueInstance[] = [
  { id: "kafka-prod", name: "kafka-production", displayName: "Production Kafka Cluster", type: "kafka", host: "kafka-broker-1.internal", port: 9092, version: "3.7.0", status: "healthy", brokerCount: 3, replicationFactor: 3, lastSeenAt: new Date(Date.now() - 1000).toISOString(), tags: { env: "production" } },
  { id: "kafka-staging", name: "kafka-staging", displayName: "Staging Kafka", type: "kafka", host: "kafka-staging.internal", port: 9092, version: "3.6.0", status: "healthy", brokerCount: 1, replicationFactor: 1, lastSeenAt: new Date(Date.now() - 3000).toISOString(), tags: { env: "staging" } },
  { id: "confluent-prod", name: "confluent-production", displayName: "Confluent Platform Production", type: "confluent-kafka", host: "confluent-broker-1.internal", port: 9092, version: "7.6.0", status: "healthy", brokerCount: 5, replicationFactor: 3, lastSeenAt: new Date(Date.now() - 2000).toISOString(), tags: { env: "production" } },
  { id: "rabbitmq-prod", name: "rabbitmq-production", displayName: "Production RabbitMQ Cluster", type: "rabbitmq", host: "rabbitmq-1.internal", port: 5672, version: "3.13.0", status: "healthy", brokerCount: 3, lastSeenAt: new Date(Date.now() - 1500).toISOString(), tags: { env: "production" } },
  { id: "rabbitmq-staging", name: "rabbitmq-staging", displayName: "Staging RabbitMQ", type: "rabbitmq", host: "rabbitmq-staging.internal", port: 5672, version: "3.12.12", status: "degraded", brokerCount: 1, lastSeenAt: new Date(Date.now() - 90000).toISOString(), tags: { env: "staging" } },
  { id: "nats-core-prod", name: "nats-production", displayName: "Production NATS Core", type: "nats-core", host: "nats-prod.internal", port: 4222, version: "2.10.16", status: "healthy", brokerCount: 3, lastSeenAt: new Date(Date.now() - 1000).toISOString(), tags: { env: "production" } },
  { id: "nats-core-staging", name: "nats-staging", displayName: "Staging NATS", type: "nats-core", host: "nats-staging.internal", port: 4222, version: "2.10.14", status: "degraded", brokerCount: 1, lastSeenAt: new Date(Date.now() - 120000).toISOString(), tags: { env: "staging" } },
  { id: "nats-js-prod", name: "nats-jetstream-production", displayName: "Production NATS JetStream", type: "nats-jetstream", host: "nats-js-prod.internal", port: 4222, version: "2.10.16", status: "healthy", brokerCount: 3, replicationFactor: 3, lastSeenAt: new Date(Date.now() - 500).toISOString(), tags: { env: "production" } },
];

const QUEUE_METRIC_DEFS: Record<string, { name: string; base: number; amplitude: number; floor?: number; ceil?: number; spikeChance?: number }[]> = {
  kafka: [
    { name: "db.kafka.messages_in_per_sec", base: 18500, amplitude: 8000, floor: 100 },
    { name: "db.kafka.bytes_in_per_sec", base: 25_000_000, amplitude: 10_000_000, floor: 0 },
    { name: "db.kafka.bytes_out_per_sec", base: 32_000_000, amplitude: 15_000_000, floor: 0 },
    { name: "db.kafka.under_replicated_partitions", base: 0, amplitude: 0, floor: 0, spikeChance: 0.005 },
    { name: "db.kafka.offline_partitions", base: 0, amplitude: 0, floor: 0 },
    { name: "db.kafka.active_controller_count", base: 1, amplitude: 0, floor: 0, ceil: 1 },
    { name: "db.kafka.request_queue_size", base: 45, amplitude: 30, floor: 0, spikeChance: 0.02 },
    { name: "db.kafka.response_queue_size", base: 28, amplitude: 20, floor: 0 },
    { name: "db.kafka.request_latency_ms", base: 5.2, amplitude: 3, floor: 0, spikeChance: 0.03 },
    { name: "db.kafka.produce_error_rate", base: 0.01, amplitude: 0.05, floor: 0 },
    { name: "db.kafka.consumer_lag", base: 1250, amplitude: 800, floor: 0, spikeChance: 0.02 },
    { name: "db.kafka.network_processor_avg_idle_pct", base: 85, amplitude: 10, floor: 0, ceil: 100 },
  ],
  "confluent-kafka": [
    { name: "db.confluent_kafka.messages_in_per_sec", base: 32000, amplitude: 12000, floor: 100 },
    { name: "db.confluent_kafka.bytes_in_per_sec", base: 45_000_000, amplitude: 18_000_000, floor: 0 },
    { name: "db.confluent_kafka.under_replicated_partitions", base: 0, amplitude: 0, floor: 0, spikeChance: 0.003 },
    { name: "db.confluent_kafka.schema_registry_count", base: 145, amplitude: 5, floor: 0 },
    { name: "db.confluent_kafka.connect_connector_count", base: 12, amplitude: 0, floor: 0 },
    { name: "db.confluent_kafka.connect_task_count", base: 48, amplitude: 2, floor: 0 },
    { name: "db.confluent_kafka.ksqldb_queries_active", base: 8, amplitude: 1, floor: 0 },
    { name: "db.confluent_kafka.consumer_lag", base: 850, amplitude: 500, floor: 0 },
    { name: "db.confluent_kafka.cluster_link_count", base: 3, amplitude: 0, floor: 0 },
    { name: "db.confluent_kafka.request_latency_ms", base: 3.8, amplitude: 2, floor: 0 },
  ],
  rabbitmq: [
    { name: "db.rabbitmq.messages_ready", base: 4200, amplitude: 2000, floor: 0, spikeChance: 0.03 },
    { name: "db.rabbitmq.messages_unacknowledged", base: 850, amplitude: 400, floor: 0 },
    { name: "db.rabbitmq.messages_total", base: 5050, amplitude: 2300, floor: 0 },
    { name: "db.rabbitmq.publish_rate", base: 4200, amplitude: 1800, floor: 0 },
    { name: "db.rabbitmq.deliver_rate", base: 3950, amplitude: 1700, floor: 0 },
    { name: "db.rabbitmq.ack_rate", base: 3900, amplitude: 1700, floor: 0 },
    { name: "db.rabbitmq.connections", base: 145, amplitude: 30, floor: 5, ceil: 5000 },
    { name: "db.rabbitmq.channels", base: 420, amplitude: 100, floor: 0 },
    { name: "db.rabbitmq.queues", base: 85, amplitude: 5, floor: 0 },
    { name: "db.rabbitmq.consumers", base: 230, amplitude: 50, floor: 0 },
    { name: "db.rabbitmq.node_disk_free_bytes", base: 45_000_000_000, amplitude: 2_000_000_000, floor: 0 },
    { name: "db.rabbitmq.node_mem_used_bytes", base: 2_800_000_000, amplitude: 800_000_000, floor: 0 },
    { name: "db.rabbitmq.cluster_partition_count", base: 0, amplitude: 0, floor: 0 },
  ],
  "nats-core": [
    { name: "db.nats_core.connections", base: 850, amplitude: 200, floor: 0, ceil: 100000 },
    { name: "db.nats_core.subscriptions", base: 3200, amplitude: 800, floor: 0 },
    { name: "db.nats_core.in_msgs_rate", base: 12500, amplitude: 5000, floor: 0 },
    { name: "db.nats_core.out_msgs_rate", base: 11800, amplitude: 4800, floor: 0 },
    { name: "db.nats_core.in_bytes_rate", base: 18_000_000, amplitude: 7_000_000, floor: 0 },
    { name: "db.nats_core.out_bytes_rate", base: 17_500_000, amplitude: 7_200_000, floor: 0 },
    { name: "db.nats_core.slow_consumer_count", base: 0, amplitude: 0, floor: 0, spikeChance: 0.01 },
    { name: "db.nats_core.route_count", base: 6, amplitude: 0, floor: 0 },
    { name: "db.nats_core.gateway_count", base: 3, amplitude: 0, floor: 0 },
    { name: "db.nats_core.latency_ms", base: 1.2, amplitude: 0.8, floor: 0, spikeChance: 0.02 },
  ],
  "nats-jetstream": [
    { name: "db.nats_jetstream.streams", base: 42, amplitude: 3, floor: 0 },
    { name: "db.nats_jetstream.consumers", base: 180, amplitude: 20, floor: 0 },
    { name: "db.nats_jetstream.messages_total", base: 8_500_000, amplitude: 1_200_000, floor: 0 },
    { name: "db.nats_jetstream.bytes_total", base: 125_000_000_000, amplitude: 15_000_000_000, floor: 0 },
    { name: "db.nats_jetstream.messages_pending", base: 3200, amplitude: 1500, floor: 0, spikeChance: 0.02 },
    { name: "db.nats_jetstream.ack_pending", base: 850, amplitude: 400, floor: 0 },
    { name: "db.nats_jetstream.redelivery_rate", base: 0.5, amplitude: 2, floor: 0 },
    { name: "db.nats_jetstream.stream_replicas", base: 3, amplitude: 0, floor: 0 },
    { name: "db.nats_jetstream.raft_leader", base: 1, amplitude: 0, floor: 0, ceil: 3 },
    { name: "db.nats_jetstream.publish_latency_ms", base: 2.4, amplitude: 1.5, floor: 0, spikeChance: 0.03 },
  ],
};

export function getMockQueueMetrics(
  instanceId: string,
  queueType: string,
  from: Date,
  to: Date,
  stepSeconds: number,
): MockMetricPoint[] {
  const defs = QUEUE_METRIC_DEFS[queueType] || QUEUE_METRIC_DEFS.kafka;
  const rangeMs = to.getTime() - from.getTime();
  const points = Math.min(Math.floor(rangeMs / (stepSeconds * 1000)), 500);
  
  const allPoints: MockMetricPoint[] = [];
  for (const def of defs) {
    const series = generateMetricSeries(def.name, instanceId, points, stepSeconds * 1000, def.base, def.amplitude, {
      floor: def.floor,
      ceil: def.ceil,
      spikeChance: def.spikeChance,
    });
    allPoints.push(...series);
  }
  return allPoints;
}

// ─── Kafka Topic Stats ─────────────────────────────────────────────────────────

export interface MockKafkaTopic {
  topicName: string;
  partitionCount: number;
  replicationFactor: number;
  messageRate: number;
  byteRate: number;
  consumerGroups: number;
  totalMessages: number;
  lastMessageAt: string;
}

export const MOCK_KAFKA_TOPICS: MockKafkaTopic[] = [
  { topicName: "telemetry.metrics", partitionCount: 12, replicationFactor: 3, messageRate: 12500, byteRate: 18_000_000, consumerGroups: 4, totalMessages: 8_500_000_000, lastMessageAt: new Date(Date.now() - 1000).toISOString() },
  { topicName: "telemetry.logs", partitionCount: 8, replicationFactor: 3, messageRate: 4200, byteRate: 12_000_000, consumerGroups: 3, totalMessages: 3_200_000_000, lastMessageAt: new Date(Date.now() - 500).toISOString() },
  { topicName: "telemetry.traces", partitionCount: 6, replicationFactor: 3, messageRate: 1800, byteRate: 8_500_000, consumerGroups: 2, totalMessages: 1_500_000_000, lastMessageAt: new Date(Date.now() - 800).toISOString() },
  { topicName: "orders.events", partitionCount: 4, replicationFactor: 3, messageRate: 850, byteRate: 2_500_000, consumerGroups: 5, totalMessages: 45_000_000, lastMessageAt: new Date(Date.now() - 200).toISOString() },
  { topicName: "user.activity", partitionCount: 2, replicationFactor: 3, messageRate: 3200, byteRate: 1_200_000, consumerGroups: 3, totalMessages: 120_000_000, lastMessageAt: new Date(Date.now() - 100).toISOString() },
  { topicName: "payment.transactions", partitionCount: 3, replicationFactor: 3, messageRate: 420, byteRate: 3_800_000, consumerGroups: 6, totalMessages: 8_500_000, lastMessageAt: new Date(Date.now() - 50).toISOString() },
];

// ─── RabbitMQ Queue Stats ──────────────────────────────────────────────────────

export interface MockRabbitQueue {
  queueName: string;
  vhost: string;
  messages: number;
  messagesReady: number;
  messagesUnacknowledged: number;
  consumers: number;
  publishRate: number;
  deliverRate: number;
  state: "running" | "idle" | "flow";
}

export const MOCK_RABBITMQ_QUEUES: MockRabbitQueue[] = [
  { queueName: "telemetry.metrics.ingest", vhost: "/", messages: 1250, messagesReady: 850, messagesUnacknowledged: 400, consumers: 8, publishRate: 4200, deliverRate: 3950, state: "running" },
  { queueName: "telemetry.logs.process", vhost: "/", messages: 3200, messagesReady: 2800, messagesUnacknowledged: 400, consumers: 4, publishRate: 1800, deliverRate: 1650, state: "running" },
  { queueName: "orders.processing", vhost: "production", messages: 85, messagesReady: 12, messagesUnacknowledged: 73, consumers: 12, publishRate: 450, deliverRate: 448, state: "running" },
  { queueName: "notifications.send", vhost: "production", messages: 0, messagesReady: 0, messagesUnacknowledged: 0, consumers: 5, publishRate: 120, deliverRate: 120, state: "idle" },
  { queueName: "dead-letter", vhost: "/", messages: 3, messagesReady: 3, messagesUnacknowledged: 0, consumers: 1, publishRate: 0.5, deliverRate: 0, state: "idle" },
  { queueName: "payments.verify", vhost: "production", messages: 450, messagesReady: 420, messagesUnacknowledged: 30, consumers: 6, publishRate: 280, deliverRate: 275, state: "running" },
];
