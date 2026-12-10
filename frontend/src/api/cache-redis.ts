import { iamClient } from "./iam";
import { config } from "@/config";
import type { MockCacheInstance } from "@/mocks/cache-monitoring-data";
import { MOCK_CACHE_INSTANCES } from "@/mocks/cache-monitoring-data";

export type RedisInstance = MockCacheInstance;

const BASE = "/cache-monitoring/redis";

export const ENDPOINTS = {
  LIST: BASE,
  DETAIL: (id: string) => `${BASE}/${id}`,
  METRICS: (id: string) => `${BASE}/${id}/metrics`,
} as const;

const mockInstances = MOCK_CACHE_INSTANCES.filter((i) => i.type === "redis");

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

export async function listInstances(): Promise<RedisInstance[]> {
  if (config.useMock) return mockInstances;
  const data = await iamClient.get<{ instances?: RedisInstance[] } | RedisInstance[]>(ENDPOINTS.LIST);
  return Array.isArray(data) ? data : (data?.instances ?? []);
}

export async function getInstance(id: string): Promise<RedisInstance | null> {
  if (config.useMock) return mockInstances.find((i) => i.id === id) ?? null;
  const data = await iamClient.get<{ instance?: RedisInstance } | RedisInstance>(ENDPOINTS.DETAIL(id));
  return (data as { instance?: RedisInstance })?.instance ?? (data as RedisInstance) ?? null;
}

export async function getMetrics(
  instanceId: string,
  from?: string,
  to?: string,
): Promise<Record<string, ReturnType<typeof genSeries>>> {
  if (config.useMock) {
    return {
      memory_usage: genSeries(2.4e9, 5e8),
      hit_rate: genSeries(99.5, 0.4),
      ops_per_sec: genSeries(12500, 4000),
      connected_clients: genSeries(185, 50),
      evicted_keys: genSeries(15, 40),
      keyspace_hits: genSeries(850000, 200000),
      keyspace_misses: genSeries(4200, 1800),
      fragmentation_ratio: genSeries(1.05, 0.12),
    };
  }
  return iamClient.get(ENDPOINTS.METRICS(instanceId), {
    params: { from, to },
  });
}
