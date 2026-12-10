import { iamClient } from "./iam";
import { config } from "@/config";
import type { MockQueueInstance } from "@/mocks/queueing-monitoring-data";

export type NatsCoreInstance = MockQueueInstance;

export interface NatsCoreClusterSummary {
  servers: number;
  connections: number;
  messagesPerSec: number;
  slowConsumers: number;
  subscriptions: number;
}

export interface NatsCoreSubjectRow {
  subject: string;
  messagesPerSec: number;
  subscribers: number;
  bytesPerSec: number;
}

export interface NatsCoreEvent {
  type: "info" | "warning" | "error" | "success" | "default";
  title: string;
  time?: string;
  description?: string;
}

const BASE = "/queueing-monitoring/nats-core";

export const ENDPOINTS = {
  LIST: BASE,
  DETAIL: (id: string) => `${BASE}/${id}`,
  METRICS: (id: string) => `${BASE}/${id}/metrics`,
  SUMMARY: `${BASE}/summary`,
  SUBJECTS: `${BASE}/subjects`,
  EVENTS: (id: string) => `${BASE}/${id}/events`,
} as const;

const mockInstances: MockQueueInstance[] = [
  { id: "nats-core-prod", name: "nats-production", displayName: "Production NATS Core", type: "nats-core", host: "nats-prod.internal", port: 4222, version: "2.10.16", status: "healthy", brokerCount: 3, lastSeenAt: new Date().toISOString(), tags: { env: "production" } },
  { id: "nats-core-staging", name: "nats-staging", displayName: "Staging NATS", type: "nats-core", host: "nats-staging.internal", port: 4222, version: "2.10.14", status: "degraded", brokerCount: 1, lastSeenAt: new Date().toISOString(), tags: { env: "staging" } },
];

// Deterministic pseudo-noise: stable per index (no Math.random -> stable tests).
function noise(seed: number): number {
  return Math.sin(seed * 12.9898) * 0.5;
}

function genSeries(base: number, amp: number, pts = 60) {
  const now = Date.now();
  return Array.from({ length: pts }, (_, i) => ({
    timestamp: new Date(now - (pts - 1 - i) * 60000).toISOString(),
    metric_name: "metric",
    avg: Math.round((base + noise(i) * amp) * 100) / 100,
    min: base - amp * 0.5,
    max: base + amp * 0.5,
  }));
}

const mockSubjects: NatsCoreSubjectRow[] = [
  { subject: "orders.created", messagesPerSec: 4200, subscribers: 12, bytesPerSec: 5_400_000 },
  { subject: "orders.updated", messagesPerSec: 3100, subscribers: 9, bytesPerSec: 3_900_000 },
  { subject: "payments.authorized", messagesPerSec: 2650, subscribers: 7, bytesPerSec: 3_100_000 },
  { subject: "inventory.reserved", messagesPerSec: 1980, subscribers: 6, bytesPerSec: 2_450_000 },
  { subject: "shipments.dispatched", messagesPerSec: 1420, subscribers: 5, bytesPerSec: 1_780_000 },
  { subject: "notifications.email", messagesPerSec: 980, subscribers: 4, bytesPerSec: 720_000 },
  { subject: "telemetry.metrics", messagesPerSec: 760, subscribers: 8, bytesPerSec: 1_120_000 },
  { subject: "audit.events", messagesPerSec: 410, subscribers: 3, bytesPerSec: 540_000 },
];

const mockEvents: NatsCoreEvent[] = [
  { type: "success", title: "Server rejoined cluster", time: "2m ago", description: "Route re-established with nats-2" },
  { type: "info", title: "Configuration reloaded", time: "18m ago", description: "max_payload updated to 8MB" },
  { type: "warning", title: "Slow consumer detected", time: "1h ago", description: "Subscriber on notifications.email lagging" },
  { type: "info", title: "Connection surge", time: "3h ago", description: "Connections peaked at 1,020" },
];

export async function listInstances(): Promise<NatsCoreInstance[]> {
  if (config.useMock) return mockInstances;
  const data = await iamClient.get<{ instances?: NatsCoreInstance[] } | NatsCoreInstance[]>(ENDPOINTS.LIST);
  return Array.isArray(data) ? data : (data?.instances ?? []);
}

export async function getInstance(id: string): Promise<NatsCoreInstance | null> {
  if (config.useMock) return mockInstances.find((i) => i.id === id) ?? null;
  const data = await iamClient.get<{ instance?: NatsCoreInstance } | NatsCoreInstance>(ENDPOINTS.DETAIL(id));
  return (data as { instance?: NatsCoreInstance })?.instance ?? (data as NatsCoreInstance) ?? null;
}

export async function getMetrics(
  instanceId: string,
  from?: string,
  to?: string,
): Promise<Record<string, ReturnType<typeof genSeries>>> {
  if (config.useMock) {
    return {
      connections: genSeries(320, 80),
      in_msgs: genSeries(8500, 3000),
      out_msgs: genSeries(8200, 2900),
      subscriptions: genSeries(1450, 300),
      slow_consumers: genSeries(0, 2),
      bytes_sent: genSeries(22_000_000, 8_000_000),
      bytes_received: genSeries(18_500_000, 7_000_000),
    };
  }
  return iamClient.get(ENDPOINTS.METRICS(instanceId), {
    params: { from, to },
  });
}

export async function getClusterSummary(): Promise<NatsCoreClusterSummary> {
  if (config.useMock) {
    return {
      servers: 3,
      connections: 845,
      messagesPerSec: 15_900,
      slowConsumers: 1,
      subscriptions: 3_240,
    };
  }
  return iamClient.get<NatsCoreClusterSummary>(ENDPOINTS.SUMMARY);
}

export async function getSubjects(): Promise<NatsCoreSubjectRow[]> {
  if (config.useMock) return mockSubjects;
  const data = await iamClient.get<{ subjects?: NatsCoreSubjectRow[] } | NatsCoreSubjectRow[]>(ENDPOINTS.SUBJECTS);
  return Array.isArray(data) ? data : (data?.subjects ?? []);
}

export async function getEvents(instanceId: string): Promise<NatsCoreEvent[]> {
  if (config.useMock) return mockEvents;
  const data = await iamClient.get<{ events?: NatsCoreEvent[] } | NatsCoreEvent[]>(ENDPOINTS.EVENTS(instanceId));
  return Array.isArray(data) ? data : (data?.events ?? []);
}
