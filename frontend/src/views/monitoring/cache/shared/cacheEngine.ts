// Shared engine descriptors + metric-key mapping for cache monitoring.
// Redis / Memcache / Valkey expose different raw metric keys; this normalizes
// them to a canonical vocabulary so the overview/detail composables stay DRY.

import * as redisApi from "@/api/cache-redis";
import * as memcacheApi from "@/api/cache-memcache";
import * as valkeyApi from "@/api/cache-valkey";
import type { MockCacheInstance } from "@/mocks/cache-monitoring-data";

export type CacheEngineKey = "redis" | "memcache" | "valkey";

export type MetricSeries = { timestamp: string; metric_name: string; avg: number; min: number; max: number };

export interface CacheEngineApi {
  listInstances: () => Promise<MockCacheInstance[]>;
  getInstance: (id: string) => Promise<MockCacheInstance | null>;
  getMetrics: (id: string, from?: string, to?: string) => Promise<Record<string, MetricSeries[]>>;
}

export interface CacheEngineConfig {
  key: CacheEngineKey;
  label: string;
  icon: string;
  overviewPath: string;
  detailRouteName: string;
  api: CacheEngineApi;
  /** Canonical metric-key → engine-specific raw key. */
  metricKeys: {
    memory: string;
    hitRate: string;
    throughput: string;
    clients: string;
    evictions: string;
  };
  /** Whether this engine reports per-command counters (memcache). */
  commandKeys?: { label: string; key: string }[];
}

export const CACHE_ENGINES: Record<CacheEngineKey, CacheEngineConfig> = {
  redis: {
    key: "redis",
    label: "Redis",
    icon: "simple-icons:redis",
    overviewPath: "/signals/cache/redis",
    detailRouteName: "CacheRedisDetail",
    api: redisApi as unknown as CacheEngineApi,
    metricKeys: {
      memory: "memory_usage",
      hitRate: "hit_rate",
      throughput: "ops_per_sec",
      clients: "connected_clients",
      evictions: "evicted_keys",
    },
    commandKeys: [
      { label: "Keyspace hits", key: "keyspace_hits" },
      { label: "Keyspace misses", key: "keyspace_misses" },
    ],
  },
  memcache: {
    key: "memcache",
    label: "Memcache",
    icon: "carbon:cache",
    overviewPath: "/signals/cache/memcache",
    detailRouteName: "CacheMemcacheDetail",
    api: memcacheApi as unknown as CacheEngineApi,
    metricKeys: {
      memory: "bytes",
      hitRate: "hit_rate",
      throughput: "cmd_get",
      clients: "curr_connections",
      evictions: "evictions",
    },
    commandKeys: [
      { label: "GET", key: "cmd_get" },
      { label: "SET", key: "cmd_set" },
    ],
  },
  valkey: {
    key: "valkey",
    label: "Valkey",
    icon: "carbon:cache",
    overviewPath: "/signals/cache/valkey",
    detailRouteName: "CacheValkeyDetail",
    api: valkeyApi as unknown as CacheEngineApi,
    metricKeys: {
      memory: "memory_usage",
      hitRate: "hit_rate",
      throughput: "ops_per_sec",
      clients: "connected_clients",
      evictions: "evicted_keys",
    },
    commandKeys: [
      { label: "Keyspace hits", key: "keyspace_hits" },
      { label: "Keyspace misses", key: "keyspace_misses" },
    ],
  },
};

export type StatusVariant = "success" | "warning" | "error" | "default";

export function statusVariant(status: string): StatusVariant {
  if (status === "healthy") return "success";
  if (status === "degraded") return "warning";
  if (status === "unreachable") return "error";
  return "default";
}
