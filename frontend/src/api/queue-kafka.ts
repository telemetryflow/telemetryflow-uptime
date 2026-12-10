import { iamClient } from "./iam";
import { config } from "@/config";
import type { MockQueueInstance } from "@/mocks/queueing-monitoring-data";
import { MOCK_QUEUE_INSTANCES } from "@/mocks/queueing-monitoring-data";

export type KafkaInstance = MockQueueInstance;

export interface KafkaClusterSummary {
  brokers: number;
  topics: number;
  partitions: number;
  messagesInPerSec: number;
  messagesOutPerSec: number;
  totalConsumerLag: number;
  underReplicatedPartitions: number;
  consumerGroups: number;
}

export interface KafkaTopicRow {
  name: string;
  partitions: number;
  replicationFactor: number;
  messagesPerSec: number;
  sizeBytes: number;
  consumerLag: number;
}

export interface KafkaConsumerGroupRow {
  groupId: string;
  state: string;
  members: number;
  topics: number;
  totalLag: number;
}

export interface KafkaEvent {
  type: "info" | "warning" | "error" | "success" | "default";
  title: string;
  time?: string;
  description?: string;
}

const BASE = "/queueing-monitoring/kafka";

export const ENDPOINTS = {
  LIST: BASE,
  DETAIL: (id: string) => `${BASE}/${id}`,
  METRICS: (id: string) => `${BASE}/${id}/metrics`,
  SUMMARY: `${BASE}/summary`,
  TOPICS: `${BASE}/topics`,
  CONSUMER_GROUPS: `${BASE}/consumer-groups`,
  EVENTS: (id: string) => `${BASE}/${id}/events`,
} as const;

const mockInstances = MOCK_QUEUE_INSTANCES.filter((i) => i.type === "kafka");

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

export async function listInstances(): Promise<KafkaInstance[]> {
  if (config.useMock) return mockInstances;
  const data = await iamClient.get<{ instances?: KafkaInstance[] } | KafkaInstance[]>(ENDPOINTS.LIST);
  return Array.isArray(data) ? data : (data?.instances ?? []);
}

export async function getInstance(id: string): Promise<KafkaInstance | null> {
  if (config.useMock) return mockInstances.find((i) => i.id === id) ?? null;
  const data = await iamClient.get<{ instance?: KafkaInstance } | KafkaInstance>(ENDPOINTS.DETAIL(id));
  return (data as { instance?: KafkaInstance })?.instance ?? (data as KafkaInstance) ?? null;
}

export async function getMetrics(
  instanceId: string,
  from?: string,
  to?: string,
): Promise<Record<string, ReturnType<typeof genSeries>>> {
  if (config.useMock) {
    return {
      messages_in_per_sec: genSeries(18500, 8000),
      bytes_in_per_sec: genSeries(25_000_000, 10_000_000),
      bytes_out_per_sec: genSeries(32_000_000, 15_000_000),
      under_replicated_partitions: genSeries(0, 0),
      consumer_lag: genSeries(1250, 800),
      request_latency_ms: genSeries(5.2, 3),
      active_controller_count: genSeries(1, 0),
    };
  }
  return iamClient.get(ENDPOINTS.METRICS(instanceId), {
    params: { from, to },
  });
}

// ── Deterministic mock topic catalog ────────────────────────────────
const TOPIC_NAMES = [
  "orders.events",
  "payments.transactions",
  "users.activity",
  "inventory.updates",
  "notifications.outbound",
  "telemetry.metrics",
  "audit.log",
  "shipping.tracking",
  "recommendations.stream",
  "clickstream.raw",
];

function buildTopics(): KafkaTopicRow[] {
  return TOPIC_NAMES.map((name, i) => ({
    name,
    partitions: 6 + ((i * 3) % 18),
    replicationFactor: i % 4 === 0 ? 2 : 3,
    messagesPerSec: 12_000 - i * 950,
    sizeBytes: (8 - (i % 5)) * 1024 * 1024 * 1024 + i * 512 * 1024 * 1024,
    consumerLag: i % 3 === 0 ? 4200 - i * 250 : i * 180,
  }));
}

const GROUP_NAMES = [
  "order-processor",
  "payment-settler",
  "activity-indexer",
  "inventory-sync",
  "notification-worker",
  "metrics-aggregator",
  "audit-archiver",
  "shipping-updater",
];

function buildConsumerGroups(): KafkaConsumerGroupRow[] {
  return GROUP_NAMES.map((groupId, i) => ({
    groupId,
    state: i === 2 ? "Rebalancing" : i === 5 ? "Empty" : "Stable",
    members: 1 + ((i * 2) % 8),
    topics: 1 + (i % 4),
    totalLag: i % 2 === 0 ? 5200 - i * 400 : i * 320,
  }));
}

export async function getClusterSummary(): Promise<KafkaClusterSummary> {
  if (config.useMock) {
    const topics = buildTopics();
    const groups = buildConsumerGroups();
    return {
      brokers: mockInstances.reduce((acc, i) => acc + (i.brokerCount ?? 0), 0),
      topics: topics.length,
      partitions: topics.reduce((acc, t) => acc + t.partitions, 0),
      messagesInPerSec: topics.reduce((acc, t) => acc + t.messagesPerSec, 0),
      messagesOutPerSec: Math.round(topics.reduce((acc, t) => acc + t.messagesPerSec, 0) * 1.18),
      totalConsumerLag: groups.reduce((acc, g) => acc + g.totalLag, 0),
      underReplicatedPartitions: 2,
      consumerGroups: groups.length,
    };
  }
  return iamClient.get(ENDPOINTS.SUMMARY);
}

export async function getTopics(): Promise<KafkaTopicRow[]> {
  if (config.useMock) return buildTopics();
  const data = await iamClient.get<{ topics?: KafkaTopicRow[] } | KafkaTopicRow[]>(ENDPOINTS.TOPICS);
  return Array.isArray(data) ? data : (data?.topics ?? []);
}

export async function getConsumerGroups(): Promise<KafkaConsumerGroupRow[]> {
  if (config.useMock) return buildConsumerGroups();
  const data = await iamClient.get<{ groups?: KafkaConsumerGroupRow[] } | KafkaConsumerGroupRow[]>(
    ENDPOINTS.CONSUMER_GROUPS,
  );
  return Array.isArray(data) ? data : (data?.groups ?? []);
}

export async function getInstanceEvents(instanceId: string): Promise<KafkaEvent[]> {
  if (config.useMock) {
    return [
      { type: "success", title: "Broker joined cluster", time: "2m ago", description: "broker-3 rejoined the ISR set" },
      { type: "info", title: "Partition reassignment completed", time: "18m ago", description: "orders.events rebalanced" },
      { type: "warning", title: "Under-replicated partitions detected", time: "1h ago", description: "2 partitions below RF" },
      { type: "info", title: "Consumer group rebalanced", time: "3h ago", description: "activity-indexer added a member" },
    ];
  }
  return iamClient.get(ENDPOINTS.EVENTS(instanceId));
}
