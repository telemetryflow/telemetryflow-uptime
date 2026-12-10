import { iamClient } from "./iam";
import { config } from "@/config";

export interface PubSubInstance {
  id: string;
  name: string;
  displayName: string;
  type: "pub-sub";
  host: string;
  port: number;
  version: string;
  status: "healthy" | "degraded" | "unreachable";
  region?: string;
  lastSeenAt: string;
  tags: Record<string, string>;
}

export interface PubSubSummary {
  topics: number;
  subscriptions: number;
  publishRate: number;
  subscribeRate: number;
  unackedMessages: number;
  deadLetterTopics: number;
  avgMessageSize: number;
  totalStorage: number;
}

export interface PubSubSubscriptionRow {
  subscription: string;
  topic: string;
  ackRate: number;
  unacked: number;
  deadLetter: boolean;
  oldestUnackedAt: string;
  status: "active" | "paused" | "error";
}

export interface PubSubEvent {
  type: "info" | "warning" | "error" | "success" | "default";
  title: string;
  time?: string;
  description?: string;
}

const BASE = "/queueing-monitoring/pub-sub";

export const ENDPOINTS = {
  LIST: BASE,
  DETAIL: (id: string) => `${BASE}/${id}`,
  METRICS: (id: string) => `${BASE}/${id}/metrics`,
  SUMMARY: `${BASE}/summary`,
  SUBSCRIPTIONS: `${BASE}/subscriptions`,
  EVENTS: (id: string) => `${BASE}/${id}/events`,
} as const;

const mockInstances: PubSubInstance[] = [
  {
    id: "pubsub-prod",
    name: "pubsub-production",
    displayName: "Production Pub/Sub",
    type: "pub-sub",
    host: "pubsub.googleapis.com",
    port: 443,
    version: "2024.07",
    status: "healthy",
    region: "asia-southeast2",
    lastSeenAt: new Date(Date.now() - 1000).toISOString(),
    tags: { env: "production", cloud: "gcp" },
  },
  {
    id: "pubsub-staging",
    name: "pubsub-staging",
    displayName: "Staging Pub/Sub",
    type: "pub-sub",
    host: "pubsub.googleapis.com",
    port: 443,
    version: "2024.07",
    status: "degraded",
    region: "asia-southeast2",
    lastSeenAt: new Date(Date.now() - 90000).toISOString(),
    tags: { env: "staging", cloud: "gcp" },
  },
];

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

export async function listInstances(): Promise<PubSubInstance[]> {
  if (config.useMock) return mockInstances;
  const data = await iamClient.get<{ instances?: PubSubInstance[] } | PubSubInstance[]>(ENDPOINTS.LIST);
  return Array.isArray(data) ? data : (data?.instances ?? []);
}

export async function getInstance(id: string): Promise<PubSubInstance | null> {
  if (config.useMock) return mockInstances.find((i) => i.id === id) ?? null;
  const data = await iamClient.get<{ instance?: PubSubInstance } | PubSubInstance>(ENDPOINTS.DETAIL(id));
  return (data as { instance?: PubSubInstance })?.instance ?? (data as PubSubInstance) ?? null;
}

export async function getMetrics(
  instanceId: string,
  from?: string,
  to?: string,
): Promise<Record<string, ReturnType<typeof genSeries>>> {
  if (config.useMock) {
    return {
      publish_rate: genSeries(14600, 5200),
      subscribe_rate: genSeries(13200, 4800),
      unacked_messages: genSeries(3200, 1400),
      dead_letter_count: genSeries(18, 8),
      request_latency_ms: genSeries(42, 18),
      avg_message_size: genSeries(2048, 600),
    };
  }
  return iamClient.get(ENDPOINTS.METRICS(instanceId), { params: { from, to } });
}

const PROJECT = "tf-platform";

const TOPIC_BASE_NAMES = [
  "traces",
  "metrics",
  "logs",
  "audit-events",
  "user-activity",
  "billing-events",
  "inventory-updates",
  "alerts",
  "deployments",
  "iot-telemetry",
];

const SUB_BASE_NAMES = [
  "processor",
  "aggregator",
  "indexer",
  "worker",
  "archiver",
  "streamer",
  "enricher",
  "dispatcher",
  "monitor",
  "forwarder",
];

function buildSubscriptions(): PubSubSubscriptionRow[] {
  return TOPIC_BASE_NAMES.map((topicName, i) => {
    const subName = SUB_BASE_NAMES[i % SUB_BASE_NAMES.length];
    return {
      subscription: `projects/${PROJECT}/subscriptions/${topicName}-${subName}`,
      topic: `projects/${PROJECT}/topics/${topicName}`,
      ackRate: 1380 - i * 92,
      unacked: i % 3 === 0 ? 2400 - i * 180 : i * 120,
      deadLetter: i % 4 === 0,
      oldestUnackedAt: new Date(Date.now() - (i + 1) * 95000).toISOString(),
      status: (i === 4 ? "paused" : i === 7 ? "error" : "active") as "active" | "paused" | "error",
    };
  });
}

export async function getSummary(): Promise<PubSubSummary> {
  if (config.useMock) {
    const subs = buildSubscriptions();
    return {
      topics: TOPIC_BASE_NAMES.length,
      subscriptions: subs.length,
      publishRate: 14600,
      subscribeRate: 13200,
      unackedMessages: subs.reduce((acc, s) => acc + s.unacked, 0),
      deadLetterTopics: subs.filter((s) => s.deadLetter).length,
      avgMessageSize: 2048,
      totalStorage: 8_500_000_000,
    };
  }
  return iamClient.get(ENDPOINTS.SUMMARY);
}

export async function getSubscriptions(): Promise<PubSubSubscriptionRow[]> {
  if (config.useMock) return buildSubscriptions();
  const data = await iamClient.get<{ subscriptions?: PubSubSubscriptionRow[] } | PubSubSubscriptionRow[]>(
    ENDPOINTS.SUBSCRIPTIONS,
  );
  return Array.isArray(data) ? data : (data?.subscriptions ?? []);
}

export async function getInstanceEvents(instanceId: string): Promise<PubSubEvent[]> {
  if (config.useMock) {
    return [
      { type: "success", title: "Subscription ack backlog cleared", time: "3m ago", description: "traces-processor drained unacked" },
      { type: "info", title: "New topic created", time: "15m ago", description: "projects/tf-platform/topics/deployments" },
      { type: "warning", title: "Dead letter topic messages detected", time: "40m ago", description: "billing-events routed 12 messages to DLQ" },
      { type: "error", title: "Subscription error rate elevated", time: "1h ago", description: "alerts-monitor 502 from downstream" },
      { type: "info", title: "Retention policy applied", time: "3h ago", description: "Default 7-day retention enforced" },
    ];
  }
  return iamClient.get(ENDPOINTS.EVENTS(instanceId));
}
