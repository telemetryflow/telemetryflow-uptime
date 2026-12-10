import { iamClient } from "./iam";
import { config } from "@/config";
import type { MockQueueInstance } from "@/mocks/queueing-monitoring-data";
import { MOCK_QUEUE_INSTANCES } from "@/mocks/queueing-monitoring-data";

export type RabbitmqInstance = MockQueueInstance;

const BASE = "/queueing-monitoring/rabbitmq";

export const ENDPOINTS = {
  LIST: BASE,
  DETAIL: (id: string) => `${BASE}/${id}`,
  METRICS: (id: string) => `${BASE}/${id}/metrics`,
} as const;

const mockInstances = MOCK_QUEUE_INSTANCES.filter((i) => i.type === "rabbitmq");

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

export async function listInstances(): Promise<RabbitmqInstance[]> {
  if (config.useMock) return mockInstances;
  const data = await iamClient.get<{ instances?: RabbitmqInstance[] } | RabbitmqInstance[]>(ENDPOINTS.LIST);
  return Array.isArray(data) ? data : (data?.instances ?? []);
}

export async function getInstance(id: string): Promise<RabbitmqInstance | null> {
  if (config.useMock) return mockInstances.find((i) => i.id === id) ?? null;
  const data = await iamClient.get<{ instance?: RabbitmqInstance } | RabbitmqInstance>(ENDPOINTS.DETAIL(id));
  return (data as { instance?: RabbitmqInstance })?.instance ?? (data as RabbitmqInstance) ?? null;
}

export async function getMetrics(
  instanceId: string,
  from?: string,
  to?: string,
): Promise<Record<string, ReturnType<typeof genSeries>>> {
  if (config.useMock) {
    return {
      messages_ready: genSeries(4200, 2000),
      publish_rate: genSeries(4200, 1800),
      deliver_rate: genSeries(3950, 1700),
      connections: genSeries(145, 30),
      channels: genSeries(420, 100),
      queues: genSeries(85, 5),
      memory_used: genSeries(2_800_000_000, 800_000_000),
    };
  }
  return iamClient.get(ENDPOINTS.METRICS(instanceId), {
    params: { from, to },
  });
}

// --- Cluster summary / queues / exchanges -----------------------------------

export interface RabbitmqClusterSummary {
  nodes: number;
  queues: number;
  messagesReady: number;
  messagesUnacked: number;
  publishRate: number;
  deliverRate: number;
  consumers: number;
}

export type RabbitmqQueueState = "running" | "idle" | "flow";

export interface RabbitmqQueueRow {
  name: string;
  vhost: string;
  messagesReady: number;
  messagesUnacked: number;
  consumers: number;
  messageRate: number;
  state: RabbitmqQueueState;
}

export type RabbitmqExchangeType = "direct" | "fanout" | "topic" | "headers";

export interface RabbitmqExchangeRow {
  name: string;
  type: RabbitmqExchangeType;
  vhost: string;
  messageRateIn: number;
  messageRateOut: number;
}

const MOCK_QUEUES: RabbitmqQueueRow[] = [
  { name: "telemetry.metrics", vhost: "/", messagesReady: 4200, messagesUnacked: 320, consumers: 8, messageRate: 1850, state: "running" },
  { name: "telemetry.logs", vhost: "/", messagesReady: 3100, messagesUnacked: 210, consumers: 6, messageRate: 1420, state: "running" },
  { name: "telemetry.traces", vhost: "/", messagesReady: 2650, messagesUnacked: 180, consumers: 5, messageRate: 980, state: "running" },
  { name: "orders.events", vhost: "orders", messagesReady: 1240, messagesUnacked: 95, consumers: 4, messageRate: 640, state: "running" },
  { name: "payment.transactions", vhost: "payments", messagesReady: 860, messagesUnacked: 60, consumers: 3, messageRate: 410, state: "flow" },
  { name: "user.activity", vhost: "/", messagesReady: 520, messagesUnacked: 30, consumers: 2, messageRate: 220, state: "running" },
  { name: "notifications.email", vhost: "notify", messagesReady: 180, messagesUnacked: 12, consumers: 2, messageRate: 95, state: "idle" },
  { name: "notifications.sms", vhost: "notify", messagesReady: 40, messagesUnacked: 0, consumers: 1, messageRate: 18, state: "idle" },
];

const MOCK_EXCHANGES: RabbitmqExchangeRow[] = [
  { name: "telemetry.topic", type: "topic", vhost: "/", messageRateIn: 4250, messageRateOut: 4180 },
  { name: "amq.direct", type: "direct", vhost: "/", messageRateIn: 1640, messageRateOut: 1620 },
  { name: "orders.fanout", type: "fanout", vhost: "orders", messageRateIn: 720, messageRateOut: 2140 },
  { name: "payments.direct", type: "direct", vhost: "payments", messageRateIn: 410, messageRateOut: 405 },
  { name: "notify.headers", type: "headers", vhost: "notify", messageRateIn: 130, messageRateOut: 240 },
  { name: "amq.fanout", type: "fanout", vhost: "/", messageRateIn: 85, messageRateOut: 255 },
];

export async function getClusterSummary(): Promise<RabbitmqClusterSummary> {
  if (config.useMock) {
    const messagesReady = MOCK_QUEUES.reduce((s, q) => s + q.messagesReady, 0);
    const messagesUnacked = MOCK_QUEUES.reduce((s, q) => s + q.messagesUnacked, 0);
    const consumers = MOCK_QUEUES.reduce((s, q) => s + q.consumers, 0);
    return {
      nodes: 3,
      queues: MOCK_QUEUES.length,
      messagesReady,
      messagesUnacked,
      publishRate: 4200,
      deliverRate: 3950,
      consumers,
    };
  }
  return iamClient.get(`${BASE}/summary`);
}

export async function getQueues(): Promise<RabbitmqQueueRow[]> {
  if (config.useMock) return MOCK_QUEUES;
  const data = await iamClient.get<{ queues?: RabbitmqQueueRow[] } | RabbitmqQueueRow[]>(`${BASE}/queues`);
  return Array.isArray(data) ? data : (data?.queues ?? []);
}

export async function getExchanges(): Promise<RabbitmqExchangeRow[]> {
  if (config.useMock) return MOCK_EXCHANGES;
  const data = await iamClient.get<{ exchanges?: RabbitmqExchangeRow[] } | RabbitmqExchangeRow[]>(`${BASE}/exchanges`);
  return Array.isArray(data) ? data : (data?.exchanges ?? []);
}
