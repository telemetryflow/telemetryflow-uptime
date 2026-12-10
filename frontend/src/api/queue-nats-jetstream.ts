import { iamClient } from "./iam";
import { config } from "@/config";
import type { MockQueueInstance } from "@/mocks/queueing-monitoring-data";

export type NatsJetStreamInstance = MockQueueInstance;

const BASE = "/queueing-monitoring/nats-jetstream";

export const ENDPOINTS = {
  LIST: BASE,
  DETAIL: (id: string) => `${BASE}/${id}`,
  METRICS: (id: string) => `${BASE}/${id}/metrics`,
} as const;

const mockInstances: MockQueueInstance[] = [
  { id: "nats-js-prod", name: "nats-jetstream-production", displayName: "Production NATS JetStream", type: "nats-jetstream", host: "nats-js-prod.internal", port: 4222, version: "2.10.16", status: "healthy", brokerCount: 3, replicationFactor: 3, lastSeenAt: new Date().toISOString(), tags: { env: "production" } },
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

export async function listInstances(): Promise<NatsJetStreamInstance[]> {
  if (config.useMock) return mockInstances;
  const data = await iamClient.get<{ instances?: NatsJetStreamInstance[] } | NatsJetStreamInstance[]>(ENDPOINTS.LIST);
  return Array.isArray(data) ? data : (data?.instances ?? []);
}

export async function getInstance(id: string): Promise<NatsJetStreamInstance | null> {
  if (config.useMock) return mockInstances.find((i) => i.id === id) ?? null;
  const data = await iamClient.get<{ instance?: NatsJetStreamInstance } | NatsJetStreamInstance>(ENDPOINTS.DETAIL(id));
  return (data as { instance?: NatsJetStreamInstance })?.instance ?? (data as NatsJetStreamInstance) ?? null;
}

export async function getMetrics(
  instanceId: string,
  from?: string,
  to?: string,
): Promise<Record<string, ReturnType<typeof genSeries>>> {
  if (config.useMock) {
    return {
      streams: genSeries(24, 3),
      consumers: genSeries(148, 20),
      messages: genSeries(5_400_000, 1_200_000),
      bytes: genSeries(8_500_000_000, 2_000_000_000),
      api_total: genSeries(4200, 1200),
      consumer_ack: genSeries(3800, 1100),
      pending_messages: genSeries(12500, 4500),
    };
  }
  return iamClient.get(ENDPOINTS.METRICS(instanceId), {
    params: { from, to },
  });
}

export interface JetStreamClusterSummary {
  servers: number;
  streams: number;
  consumers: number;
  messages: number;
  storageBytes: number;
  slowConsumers: number;
}

export interface JetStreamStreamRow {
  name: string;
  subjects: number;
  messages: number;
  bytes: number;
  consumers: number;
  storage: string;
}

export interface JetStreamConsumerRow {
  name: string;
  stream: string;
  pending: number;
  ackPending: number;
  delivered: number;
}

const STREAM_NAMES = [
  "ORDERS",
  "EVENTS",
  "METRICS",
  "AUDIT_LOG",
  "NOTIFICATIONS",
  "PAYMENTS",
  "TELEMETRY",
  "SESSIONS",
];

const STORAGE_KINDS = ["file", "memory"];

const mockStreams: JetStreamStreamRow[] = STREAM_NAMES.map((name, i) => ({
  name,
  subjects: 2 + ((i * 3) % 9),
  messages: 250_000 + i * 187_000,
  bytes: 120_000_000 + i * 96_000_000,
  consumers: 1 + ((i * 2) % 7),
  storage: STORAGE_KINDS[i % STORAGE_KINDS.length],
}));

const mockConsumers: JetStreamConsumerRow[] = STREAM_NAMES.slice(0, 6).flatMap(
  (stream, i) => [
    {
      name: `${stream.toLowerCase()}-worker`,
      stream,
      pending: 120 + i * 340,
      ackPending: 8 + i * 12,
      delivered: 480_000 + i * 65_000,
    },
    {
      name: `${stream.toLowerCase()}-archiver`,
      stream,
      pending: 40 + i * 90,
      ackPending: 2 + i * 4,
      delivered: 210_000 + i * 33_000,
    },
  ],
);

export async function getClusterSummary(
  instanceId?: string,
): Promise<JetStreamClusterSummary> {
  if (config.useMock) {
    const messages = mockStreams.reduce((a, s) => a + s.messages, 0);
    const storageBytes = mockStreams.reduce((a, s) => a + s.bytes, 0);
    return {
      servers: 3,
      streams: mockStreams.length,
      consumers: mockConsumers.length,
      messages,
      storageBytes,
      slowConsumers: 2,
    };
  }
  return iamClient.get(`${BASE}/${instanceId ?? "cluster"}/summary`);
}

export async function getStreams(
  instanceId?: string,
): Promise<JetStreamStreamRow[]> {
  if (config.useMock) return mockStreams;
  const data = await iamClient.get<
    { streams?: JetStreamStreamRow[] } | JetStreamStreamRow[]
  >(`${BASE}/${instanceId ?? "cluster"}/streams`);
  return Array.isArray(data) ? data : (data?.streams ?? []);
}

export async function getConsumers(
  instanceId?: string,
): Promise<JetStreamConsumerRow[]> {
  if (config.useMock) return mockConsumers;
  const data = await iamClient.get<
    { consumers?: JetStreamConsumerRow[] } | JetStreamConsumerRow[]
  >(`${BASE}/${instanceId ?? "cluster"}/consumers`);
  return Array.isArray(data) ? data : (data?.consumers ?? []);
}

export interface JetStreamEvent {
  type: "info" | "warning" | "error" | "success" | "default";
  title: string;
  time?: string;
  description?: string;
}

export async function getEvents(
  instanceId: string,
): Promise<JetStreamEvent[]> {
  if (config.useMock) {
    const now = Date.now();
    return [
      { type: "success", title: "Stream ORDERS created", time: new Date(now - 3_600_000).toISOString(), description: "File storage, replication factor 3" },
      { type: "info", title: "Consumer orders-worker added", time: new Date(now - 2_400_000).toISOString(), description: "Durable pull consumer on ORDERS" },
      { type: "warning", title: "Slow consumer detected", time: new Date(now - 1_200_000).toISOString(), description: "metrics-archiver ack pending rising" },
      { type: "info", title: "Snapshot completed", time: new Date(now - 600_000).toISOString(), description: "JetStream store snapshot persisted" },
    ];
  }
  return iamClient.get(`${BASE}/${instanceId}/events`);
}
