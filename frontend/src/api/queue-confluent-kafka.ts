import { iamClient } from "./iam";
import { config } from "@/config";
import type { MockQueueInstance } from "@/mocks/queueing-monitoring-data";
import { MOCK_QUEUE_INSTANCES } from "@/mocks/queueing-monitoring-data";

export type ConfluentKafkaInstance = MockQueueInstance;

const BASE = "/queueing-monitoring/confluent-kafka";

export const ENDPOINTS = {
  LIST: BASE,
  DETAIL: (id: string) => `${BASE}/${id}`,
  METRICS: (id: string) => `${BASE}/${id}/metrics`,
} as const;

const mockInstances = MOCK_QUEUE_INSTANCES.filter((i) => i.type === "confluent-kafka");

function genSeries(base: number, amp: number, pts = 60) {
  const now = Date.now();
  return Array.from({ length: pts }, (_, i) => ({
    timestamp: new Date(now - (59 - i) * 60000).toISOString(),
    metric_name: "metric",
    avg: Math.round((base + (Math.random() - 0.5) * amp) * 100) / 100,
    min: base - amp * 0.5,
    max: base + amp * 0.5,
  }));
}

export async function listInstances(): Promise<ConfluentKafkaInstance[]> {
  if (config.useMock) return mockInstances;
  const data = await iamClient.get<{ instances?: ConfluentKafkaInstance[] } | ConfluentKafkaInstance[]>(ENDPOINTS.LIST);
  return Array.isArray(data) ? data : (data?.instances ?? []);
}

export async function getInstance(id: string): Promise<ConfluentKafkaInstance | null> {
  if (config.useMock) return mockInstances.find((i) => i.id === id) ?? null;
  const data = await iamClient.get<{ instance?: ConfluentKafkaInstance } | ConfluentKafkaInstance>(ENDPOINTS.DETAIL(id));
  return (data as { instance?: ConfluentKafkaInstance })?.instance ?? (data as ConfluentKafkaInstance) ?? null;
}

export async function getMetrics(
  instanceId: string,
  from?: string,
  to?: string,
): Promise<Record<string, ReturnType<typeof genSeries>>> {
  if (config.useMock) {
    return {
      messages_in_per_sec: genSeries(32000, 12000),
      messages_out_per_sec: genSeries(28000, 10000),
      bytes_in_per_sec: genSeries(45000000, 18000000),
      schema_registry_count: genSeries(145, 5),
      connect_connector_count: genSeries(12, 0),
      connect_task_count: genSeries(48, 2),
      ksqldb_queries_active: genSeries(8, 1),
      consumer_lag: genSeries(850, 500),
      request_latency_ms: genSeries(3.8, 2),
    };
  }
  return iamClient.get(ENDPOINTS.METRICS(instanceId), {
    params: { from, to },
  });
}

export interface ConfluentClusterSummary {
  brokers: number;
  topics: number;
  partitions: number;
  messagesInPerSec: number;
  messagesOutPerSec: number;
  totalConsumerLag: number;
  underReplicatedPartitions: number;
  /** Confluent-specific — Schema Registry subjects. */
  schemaRegistryCount: number;
  /** Confluent-specific — Kafka Connect connectors. */
  connectConnectors: number;
  /** Confluent-specific — Kafka Connect tasks. */
  connectTasks: number;
  /** Confluent-specific — active ksqlDB queries. */
  ksqlQueries: number;
}

export interface ConfluentTopicRow {
  name: string;
  partitions: number;
  replicationFactor: number;
  messagesPerSec: number;
  sizeBytes: number;
  consumerLag: number;
}

export interface ConfluentConsumerGroupRow {
  groupId: string;
  state: string;
  members: number;
  topics: number;
  totalLag: number;
}

const MOCK_TOPICS: ConfluentTopicRow[] = [
  { name: "orders.events", partitions: 12, replicationFactor: 3, messagesPerSec: 8420, sizeBytes: 4_812_000_000, consumerLag: 320 },
  { name: "payments.transactions", partitions: 8, replicationFactor: 3, messagesPerSec: 5210, sizeBytes: 2_340_000_000, consumerLag: 180 },
  { name: "user.activity", partitions: 16, replicationFactor: 3, messagesPerSec: 12040, sizeBytes: 7_120_000_000, consumerLag: 940 },
  { name: "inventory.updates", partitions: 6, replicationFactor: 3, messagesPerSec: 2130, sizeBytes: 890_000_000, consumerLag: 42 },
  { name: "notifications.outbound", partitions: 4, replicationFactor: 2, messagesPerSec: 1580, sizeBytes: 410_000_000, consumerLag: 12 },
  { name: "clickstream.raw", partitions: 24, replicationFactor: 3, messagesPerSec: 18900, sizeBytes: 15_600_000_000, consumerLag: 2100 },
  { name: "audit.log", partitions: 3, replicationFactor: 3, messagesPerSec: 640, sizeBytes: 220_000_000, consumerLag: 0 },
  { name: "cdc.postgres.public", partitions: 10, replicationFactor: 3, messagesPerSec: 3450, sizeBytes: 1_780_000_000, consumerLag: 76 },
];

const MOCK_CONSUMER_GROUPS: ConfluentConsumerGroupRow[] = [
  { groupId: "order-processor", state: "Stable", members: 6, topics: 2, totalLag: 320 },
  { groupId: "payment-settler", state: "Stable", members: 4, topics: 1, totalLag: 180 },
  { groupId: "analytics-loader", state: "Stable", members: 8, topics: 3, totalLag: 2100 },
  { groupId: "search-indexer", state: "Rebalancing", members: 5, topics: 2, totalLag: 940 },
  { groupId: "notification-dispatcher", state: "Stable", members: 3, topics: 1, totalLag: 12 },
  { groupId: "warehouse-sink", state: "Empty", members: 0, topics: 1, totalLag: 0 },
  { groupId: "fraud-detector", state: "Stable", members: 4, topics: 2, totalLag: 76 },
];

export async function getClusterSummary(): Promise<ConfluentClusterSummary> {
  if (config.useMock) {
    const totalConsumerLag = MOCK_CONSUMER_GROUPS.reduce((s, g) => s + g.totalLag, 0);
    const partitions = MOCK_TOPICS.reduce((s, t) => s + t.partitions, 0);
    return {
      brokers: 5,
      topics: MOCK_TOPICS.length,
      partitions,
      messagesInPerSec: 52340,
      messagesOutPerSec: 48120,
      totalConsumerLag,
      underReplicatedPartitions: 2,
      schemaRegistryCount: 145,
      connectConnectors: 12,
      connectTasks: 48,
      ksqlQueries: 8,
    };
  }
  return iamClient.get(`${BASE}/summary`);
}

export async function getTopics(): Promise<ConfluentTopicRow[]> {
  if (config.useMock) return MOCK_TOPICS;
  const data = await iamClient.get<{ topics?: ConfluentTopicRow[] } | ConfluentTopicRow[]>(`${BASE}/topics`);
  return Array.isArray(data) ? data : (data?.topics ?? []);
}

export async function getConsumerGroups(): Promise<ConfluentConsumerGroupRow[]> {
  if (config.useMock) return MOCK_CONSUMER_GROUPS;
  const data = await iamClient.get<{ groups?: ConfluentConsumerGroupRow[] } | ConfluentConsumerGroupRow[]>(`${BASE}/consumer-groups`);
  return Array.isArray(data) ? data : (data?.groups ?? []);
}

export function buildInstanceEvents(instance: ConfluentKafkaInstance | null): Array<{
  type: "info" | "warning" | "error" | "success" | "default";
  message: string;
  timestamp: string;
  source?: string;
}> {
  if (!instance) return [];
  const ts = instance.lastSeenAt ?? new Date().toISOString();
  return [
    { type: "success", message: `Cluster healthy — all ${instance.brokerCount ?? 0} brokers reachable`, timestamp: ts, source: "cluster" },
    { type: "info", message: "Schema Registry synced — 145 subjects registered", timestamp: ts, source: "schema-registry" },
    { type: "warning", message: "Under-replicated partitions — 2 partitions below replication factor", timestamp: ts, source: "cluster" },
  ];
}
