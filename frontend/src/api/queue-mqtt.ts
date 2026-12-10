import { iamClient } from "./iam";
import { config } from "@/config";

export interface MqttInstance {
  id: string;
  name: string;
  displayName: string;
  type: "mqtt";
  host: string;
  port: number;
  version: string;
  status: "healthy" | "degraded" | "unreachable";
  brokerCount?: number;
  lastSeenAt: string;
  tags: Record<string, string>;
}

export interface MqttBrokerSummary {
  connections: number;
  messagesPerSec: number;
  topics: number;
  subscriptions: number;
  retainedMessages: number;
  sessions: number;
  bytesInPerSec: number;
  bytesOutPerSec: number;
}

export interface MqttTopicRow {
  topic: string;
  messagesPerSec: number;
  subscribers: number;
  qos: 0 | 1 | 2;
  retained: boolean;
  lastPublishedAt: string;
}

export interface MqttEvent {
  type: "info" | "warning" | "error" | "success" | "default";
  title: string;
  time?: string;
  description?: string;
}

const BASE = "/queueing-monitoring/mqtt";

export const ENDPOINTS = {
  LIST: BASE,
  DETAIL: (id: string) => `${BASE}/${id}`,
  METRICS: (id: string) => `${BASE}/${id}/metrics`,
  SUMMARY: `${BASE}/summary`,
  TOPICS: `${BASE}/topics`,
  EVENTS: (id: string) => `${BASE}/${id}/events`,
} as const;

const mockInstances: MqttInstance[] = [
  {
    id: "mqtt-prod",
    name: "mqtt-production",
    displayName: "Production Mosquitto Cluster",
    type: "mqtt",
    host: "mqtt-broker-1.internal",
    port: 1883,
    version: "2.0.18",
    status: "healthy",
    brokerCount: 3,
    lastSeenAt: new Date(Date.now() - 1000).toISOString(),
    tags: { env: "production" },
  },
  {
    id: "mqtt-edge",
    name: "mqtt-edge-gateway",
    displayName: "Edge Gateway MQTT",
    type: "mqtt",
    host: "mqtt-edge.internal",
    port: 1883,
    version: "2.0.15",
    status: "degraded",
    brokerCount: 1,
    lastSeenAt: new Date(Date.now() - 45000).toISOString(),
    tags: { env: "edge" },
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

export async function listInstances(): Promise<MqttInstance[]> {
  if (config.useMock) return mockInstances;
  const data = await iamClient.get<{ instances?: MqttInstance[] } | MqttInstance[]>(ENDPOINTS.LIST);
  return Array.isArray(data) ? data : (data?.instances ?? []);
}

export async function getInstance(id: string): Promise<MqttInstance | null> {
  if (config.useMock) return mockInstances.find((i) => i.id === id) ?? null;
  const data = await iamClient.get<{ instance?: MqttInstance } | MqttInstance>(ENDPOINTS.DETAIL(id));
  return (data as { instance?: MqttInstance })?.instance ?? (data as MqttInstance) ?? null;
}

export async function getMetrics(
  instanceId: string,
  from?: string,
  to?: string,
): Promise<Record<string, ReturnType<typeof genSeries>>> {
  if (config.useMock) {
    return {
      publish_rate: genSeries(8400, 3200),
      subscribe_rate: genSeries(7900, 3000),
      bytes_in_per_sec: genSeries(12_000_000, 4_500_000),
      bytes_out_per_sec: genSeries(11_200_000, 4_200_000),
      connections: genSeries(1240, 280),
      subscriptions: genSeries(3650, 600),
      retained_messages: genSeries(4820, 400),
      sessions: genSeries(980, 120),
    };
  }
  return iamClient.get(ENDPOINTS.METRICS(instanceId), { params: { from, to } });
}

const TOPIC_NAMES = [
  "sensors/temperature/room1",
  "sensors/humidity/room2",
  "devices/telemetry/gateway1",
  "devices/telemetry/gateway2",
  "iot/commands/led",
  "iot/commands/fan",
  "sensors/pressure/vessel-a",
  "devices/status/gateway3",
  "iot/events/door",
  "sensors/co2/lab",
  "$SYS/broker/version",
  "$SYS/broker/uptime",
  "factory/machine/line1/temp",
  "fleet/vehicle/trk-204/position",
  "energy/meter/building-b/consumption",
];

function buildTopics(): MqttTopicRow[] {
  return TOPIC_NAMES.map((topic, i) => ({
    topic,
    messagesPerSec: 980 - i * 58,
    subscribers: ((i * 7) % 24) + 1,
    qos: (i % 3 === 0 ? 1 : i % 3 === 1 ? 0 : 2) as 0 | 1 | 2,
    retained: i % 4 === 0 || topic.startsWith("$SYS/"),
    lastPublishedAt: new Date(Date.now() - i * 1500).toISOString(),
  }));
}

export async function getBrokerSummary(): Promise<MqttBrokerSummary> {
  if (config.useMock) {
    const topics = buildTopics();
    return {
      connections: 1240,
      messagesPerSec: topics.reduce((acc, t) => acc + t.messagesPerSec, 0),
      topics: topics.length,
      subscriptions: 3650,
      retainedMessages: 4820,
      sessions: 980,
      bytesInPerSec: 12_000_000,
      bytesOutPerSec: 11_200_000,
    };
  }
  return iamClient.get(ENDPOINTS.SUMMARY);
}

export async function getTopics(): Promise<MqttTopicRow[]> {
  if (config.useMock) return buildTopics();
  const data = await iamClient.get<{ topics?: MqttTopicRow[] } | MqttTopicRow[]>(ENDPOINTS.TOPICS);
  return Array.isArray(data) ? data : (data?.topics ?? []);
}

export async function getInstanceEvents(instanceId: string): Promise<MqttEvent[]> {
  if (config.useMock) {
    return [
      { type: "success", title: "Broker bridge connected", time: "1m ago", description: "mqtt-edge bridged to mqtt-prod" },
      { type: "info", title: "New client session established", time: "6m ago", description: "device sensors/temperature/room1" },
      { type: "warning", title: "Slow subscriber detected", time: "22m ago", description: "iot/commands/fan queue growing" },
      { type: "info", title: "Retained message updated", time: "45m ago", description: "$SYS/broker/version refreshed" },
      { type: "error", title: "Client disconnected uncleanly", time: "2h ago", description: "gateway2 socket timeout" },
    ];
  }
  return iamClient.get(ENDPOINTS.EVENTS(instanceId));
}
