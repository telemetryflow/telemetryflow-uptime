import { iamClient } from "./iam";
import { config } from "@/config";
import type { MockCacheInstance } from "@/mocks/cache-monitoring-data";
import { MOCK_CACHE_INSTANCES } from "@/mocks/cache-monitoring-data";

export type MemcacheInstance = MockCacheInstance;

const BASE = "/cache-monitoring/memcache";

export const ENDPOINTS = {
  LIST: BASE,
  DETAIL: (id: string) => `${BASE}/${id}`,
  METRICS: (id: string) => `${BASE}/${id}/metrics`,
} as const;

const mockInstances = MOCK_CACHE_INSTANCES.filter((i) => i.type === "memcache");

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

export async function listInstances(): Promise<MemcacheInstance[]> {
  if (config.useMock) return mockInstances;
  const data = await iamClient.get<{ instances?: MemcacheInstance[] } | MemcacheInstance[]>(ENDPOINTS.LIST);
  return Array.isArray(data) ? data : (data?.instances ?? []);
}

export async function getInstance(id: string): Promise<MemcacheInstance | null> {
  if (config.useMock) return mockInstances.find((i) => i.id === id) ?? null;
  const data = await iamClient.get<{ instance?: MemcacheInstance } | MemcacheInstance>(ENDPOINTS.DETAIL(id));
  return (data as { instance?: MemcacheInstance })?.instance ?? (data as MemcacheInstance) ?? null;
}

export async function getMetrics(
  instanceId: string,
  from?: string,
  to?: string,
): Promise<Record<string, ReturnType<typeof genSeries>>> {
  if (config.useMock) {
    return {
      bytes: genSeries(1.2e9, 3e8),
      hit_rate: genSeries(97.2, 1.5),
      curr_connections: genSeries(250, 80),
      cmd_get: genSeries(432000, 155000),
      cmd_set: genSeries(145000, 50000),
      evictions: genSeries(8, 30),
      curr_items: genSeries(850000, 100000),
      bytes_read: genSeries(85_000_000, 30_000_000),
    };
  }
  return iamClient.get(ENDPOINTS.METRICS(instanceId), {
    params: { from, to },
  });
}
