import { iamClient } from "./iam";
import { config } from "@/config";
import type { MockQueueInstance } from "@/mocks/queueing-monitoring-data";
import { MOCK_QUEUE_INSTANCES } from "@/mocks/queueing-monitoring-data";

export type QueueType = "kafka" | "confluent-kafka" | "rabbitmq";

export interface QueueInventoryItem {
  id: string;
  name: string;
  type: string;
  host: string;
  port: number;
  status: string;
  lastSeenAt?: string;
  createdAt?: string;
  updatedAt?: string;
  /** Aggregate broker count for the cluster. */
  brokers?: number;
  /** Aggregate partition count across the cluster. */
  partitions?: number;
  /** Current throughput in messages per second. */
  messagesPerSec?: number;
  /** Aggregate consumer lag (messages behind). */
  consumerLag?: number;
}

export interface QueueInventoryListResult {
  instances: QueueInventoryItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface QueueInventoryStats {
  total: number;
  healthy: number;
  degraded: number;
  unreachable: number;
  unknown: number;
  byType: Record<string, number>;
  /** Total brokers across all clusters. */
  brokers: number;
  /** Total partitions across all clusters. */
  partitions: number;
  /** Aggregate throughput in messages per second. */
  messagesPerSec: number;
  /** Aggregate consumer lag across all clusters. */
  consumerLag: number;
}

const BASE = "/queueing-monitoring/inventory";

export const ENDPOINTS = {
  LIST: BASE,
  DETAIL: (id: string) => `${BASE}/${id}`,
  STATS: `${BASE}/stats`,
} as const;

export interface ListQueueInstancesParams {
  type?: QueueType;
  status?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

/** Deterministic 32-bit hash of a string — stable across calls (no Math.random). */
function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Derive stable aggregate telemetry for a mock instance from its id. */
function deriveAggregates(m: MockQueueInstance): {
  brokers: number;
  partitions: number;
  messagesPerSec: number;
  consumerLag: number;
} {
  const seed = hashString(m.id);
  const brokers = m.brokerCount ?? 1 + (seed % 5);
  const partitions = brokers * (12 + (seed % 40));
  const messagesPerSec =
    m.status === "unreachable" ? 0 : 500 + (seed % 20000);
  const consumerLag =
    m.status === "unreachable"
      ? 0
      : m.status === "degraded"
        ? 25000 + (seed % 50000)
        : seed % 5000;
  return { brokers, partitions, messagesPerSec, consumerLag };
}

function mockToItem(m: MockQueueInstance): QueueInventoryItem {
  const agg = deriveAggregates(m);
  return {
    id: m.id,
    name: m.name,
    type: m.type,
    host: m.host,
    port: m.port,
    status: m.status,
    lastSeenAt: m.lastSeenAt,
    brokers: agg.brokers,
    partitions: agg.partitions,
    messagesPerSec: agg.messagesPerSec,
    consumerLag: agg.consumerLag,
  };
}

const SUPPORTED_TYPES: QueueType[] = ["kafka", "confluent-kafka", "rabbitmq"];

export async function listQueueInstances(
  params: ListQueueInstancesParams = {},
): Promise<QueueInventoryListResult> {
  if (config.useMock) {
    let rows = MOCK_QUEUE_INSTANCES.filter((i) =>
      SUPPORTED_TYPES.includes(i.type as QueueType),
    ).map(mockToItem);
    if (params.type) {
      rows = rows.filter((r) => r.type === params.type);
    }
    if (params.status) {
      rows = rows.filter((r) => r.status === params.status);
    }
    if (params.search) {
      const q = params.search.toLowerCase();
      rows = rows.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.host.toLowerCase().includes(q) ||
          r.type.toLowerCase().includes(q),
      );
    }
    rows.sort((a, b) => a.name.localeCompare(b.name));
    const page = params.page ?? 1;
    const pageSize = params.pageSize ?? 20;
    const start = (page - 1) * pageSize;
    return {
      instances: rows.slice(start, start + pageSize),
      total: rows.length,
      page,
      pageSize,
      totalPages: Math.ceil(rows.length / pageSize),
    };
  }
  return iamClient.get<QueueInventoryListResult>(ENDPOINTS.LIST, {
    params,
  });
}

export async function getQueueInstance(
  id: string,
): Promise<QueueInventoryItem | null> {
  if (config.useMock) {
    const m = MOCK_QUEUE_INSTANCES.find((i) => i.id === id);
    return m ? mockToItem(m) : null;
  }
  return iamClient.get<QueueInventoryItem>(ENDPOINTS.DETAIL(id));
}

export async function getQueueInventoryStats(): Promise<QueueInventoryStats> {
  if (config.useMock) {
    const rows = MOCK_QUEUE_INSTANCES.filter((i) =>
      SUPPORTED_TYPES.includes(i.type as QueueType),
    );
    const byType: Record<string, number> = {};
    const stats: QueueInventoryStats = {
      total: rows.length,
      healthy: 0,
      degraded: 0,
      unreachable: 0,
      unknown: 0,
      byType,
      brokers: 0,
      partitions: 0,
      messagesPerSec: 0,
      consumerLag: 0,
    };
    for (const r of rows) {
      const agg = deriveAggregates(r);
      stats.brokers += agg.brokers;
      stats.partitions += agg.partitions;
      stats.messagesPerSec += agg.messagesPerSec;
      stats.consumerLag += agg.consumerLag;
      switch (r.status) {
        case "healthy":
          stats.healthy += 1;
          break;
        case "degraded":
          stats.degraded += 1;
          break;
        case "unreachable":
          stats.unreachable += 1;
          break;
        default:
          stats.unknown += 1;
          break;
      }
      byType[r.type] = (byType[r.type] ?? 0) + 1;
    }
    return stats;
  }
  return iamClient.get<QueueInventoryStats>(ENDPOINTS.STATS);
}
