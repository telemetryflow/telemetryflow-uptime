import { iamClient } from "./iam";
import { config } from "@/config";
import type { MockCacheInstance } from "@/mocks/cache-monitoring-data";
import { MOCK_CACHE_INSTANCES } from "@/mocks/cache-monitoring-data";

export type { MockCacheInstance as CacheInstance };

const BASE = "/cache-monitoring";

export const ENDPOINTS = {
  LIST_REDIS: `${BASE}/redis`,
  LIST_MEMCACHE: `${BASE}/memcache`,
  LIST_VALKEY: `${BASE}/valkey`,
  GET_INSTANCE: (id: string) => `${BASE}/instances/${id}`,
} as const;

export async function listCacheInstances(
  type: "redis" | "memcache" | "valkey",
): Promise<MockCacheInstance[]> {
  if (config.useMock) {
    return MOCK_CACHE_INSTANCES.filter((i) => i.type === type);
  }
  const endpoint =
    type === "redis"
      ? ENDPOINTS.LIST_REDIS
      : type === "memcache"
        ? ENDPOINTS.LIST_MEMCACHE
        : ENDPOINTS.LIST_VALKEY;
  const data = await iamClient.get<{ instances?: MockCacheInstance[] } | MockCacheInstance[]>(endpoint);
  return Array.isArray(data) ? data : (data?.instances ?? []);
}

export async function getCacheInstance(
  id: string,
): Promise<MockCacheInstance | null> {
  if (config.useMock) {
    return MOCK_CACHE_INSTANCES.find((i) => i.id === id) ?? null;
  }
  const data = await iamClient.get<{ instance?: MockCacheInstance } | MockCacheInstance>(ENDPOINTS.GET_INSTANCE(id));
  return (data as { instance?: MockCacheInstance })?.instance ?? (data as MockCacheInstance) ?? null;
}
