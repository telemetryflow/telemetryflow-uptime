/**
 * Hyper-Realistic Mock Data — Cache Monitoring
 * 
 * Redis, Memcache, Valkey with realistic metric patterns.
 */

import { generateMetricSeries, type MockMetricPoint } from "./db-monitoring-data";

export interface MockCacheInstance {
  id: string;
  name: string;
  displayName: string;
  type: "redis" | "memcache" | "valkey";
  host: string;
  port: number;
  version: string;
  status: "healthy" | "degraded" | "unreachable";
  mode: "standalone" | "cluster" | "sentinel";
  maxmemory: string;
  evictionPolicy: string;
  lastSeenAt: string;
  tags: Record<string, string>;
}

export const MOCK_CACHE_INSTANCES: MockCacheInstance[] = [
  { id: "redis-prod", name: "redis-production", displayName: "Production Redis Primary", type: "redis", host: "redis-prod.internal", port: 6379, version: "7.2.4", status: "healthy", mode: "standalone", maxmemory: "4gb", evictionPolicy: "allkeys-lru", lastSeenAt: new Date(Date.now() - 1000).toISOString(), tags: { env: "production", role: "cache" } },
  { id: "redis-session", name: "redis-sessions", displayName: "Session Redis Cluster", type: "redis", host: "redis-cluster.internal", port: 6379, version: "7.2.4", status: "healthy", mode: "cluster", maxmemory: "8gb", evictionPolicy: "volatile-lru", lastSeenAt: new Date(Date.now() - 2000).toISOString(), tags: { env: "production", role: "sessions" } },
  { id: "memcache-prod", name: "memcache-production", displayName: "Production Memcached", type: "memcache", host: "memcache-prod.internal", port: 11211, version: "1.6.24", status: "healthy", mode: "standalone", maxmemory: "2gb", evictionPolicy: "LRU", lastSeenAt: new Date(Date.now() - 3000).toISOString(), tags: { env: "production" } },
  { id: "valkey-prod", name: "valkey-production", displayName: "Production Valkey", type: "valkey", host: "valkey-prod.internal", port: 6379, version: "8.0.0", status: "healthy", mode: "standalone", maxmemory: "4gb", evictionPolicy: "allkeys-lru", lastSeenAt: new Date(Date.now() - 1500).toISOString(), tags: { env: "production" } },
  { id: "redis-staging", name: "redis-staging", displayName: "Staging Redis", type: "redis", host: "redis-staging.internal", port: 6379, version: "7.0.15", status: "degraded", mode: "standalone", maxmemory: "1gb", evictionPolicy: "noeviction", lastSeenAt: new Date(Date.now() - 120000).toISOString(), tags: { env: "staging" } },
];

const CACHE_METRIC_DEFS: Record<string, { name: string; base: number; amplitude: number; floor?: number; ceil?: number; spikeChance?: number; trend?: number }[]> = {
  redis: [
    { name: "db.redis.connected_clients", base: 185, amplitude: 60, floor: 10, ceil: 10000 },
    { name: "db.redis.used_memory_bytes", base: 2_400_000_000, amplitude: 500_000_000, floor: 0, ceil: 4_000_000_000 },
    { name: "db.redis.memory_usage_pct", base: 58.5, amplitude: 12, floor: 0, ceil: 100 },
    { name: "db.redis.keyspace_hits", base: 850000, amplitude: 300000, floor: 0 },
    { name: "db.redis.keyspace_misses", base: 4200, amplitude: 2000, floor: 0 },
    { name: "db.redis.hit_rate", base: 99.5, amplitude: 0.3, floor: 95, ceil: 100 },
    { name: "db.redis.evicted_keys", base: 15, amplitude: 50, floor: 0, spikeChance: 0.02 },
    { name: "db.redis.expired_keys", base: 3200, amplitude: 1200, floor: 0 },
    { name: "db.redis.ops_per_sec", base: 12500, amplitude: 5000, floor: 100 },
    { name: "db.redis.total_keys", base: 450000, amplitude: 30000, trend: 5 },
    { name: "db.redis.fragmentation_ratio", base: 1.05, amplitude: 0.15, floor: 1, ceil: 2 },
    { name: "db.redis.replication_lag_seconds", base: 0, amplitude: 1, floor: 0, spikeChance: 0.01 },
    { name: "db.redis.pubsub_channels", base: 45, amplitude: 20, floor: 0 },
    { name: "db.redis.blocked_clients", base: 3, amplitude: 5, floor: 0, spikeChance: 0.02 },
  ],
  memcache: [
    { name: "db.memcache.curr_items", base: 850000, amplitude: 100000, floor: 0 },
    { name: "db.memcache.bytes", base: 1_200_000_000, amplitude: 300_000_000, floor: 0, ceil: 2_000_000_000 },
    { name: "db.memcache.hit_rate", base: 97.2, amplitude: 1.5, floor: 90, ceil: 100 },
    { name: "db.memcache.get_hits", base: 420000, amplitude: 150000, floor: 0 },
    { name: "db.memcache.get_misses", base: 12000, amplitude: 5000, floor: 0 },
    { name: "db.memcache.evictions", base: 8, amplitude: 30, floor: 0, spikeChance: 0.03 },
    { name: "db.memcache.cmd_get", base: 432000, amplitude: 155000, floor: 0 },
    { name: "db.memcache.cmd_set", base: 145000, amplitude: 50000, floor: 0 },
    { name: "db.memcache.curr_connections", base: 250, amplitude: 80, floor: 5, ceil: 5000 },
    { name: "db.memcache.bytes_read", base: 85_000_000, amplitude: 30_000_000, floor: 0 },
    { name: "db.memcache.bytes_written", base: 120_000_000, amplitude: 45_000_000, floor: 0 },
  ],
  valkey: [
    { name: "db.valkey.connected_clients", base: 165, amplitude: 50, floor: 5 },
    { name: "db.valkey.used_memory_bytes", base: 2_100_000_000, amplitude: 400_000_000, floor: 0 },
    { name: "db.valkey.memory_usage_pct", base: 51.2, amplitude: 10, floor: 0, ceil: 100 },
    { name: "db.valkey.hit_rate", base: 99.3, amplitude: 0.4, floor: 95, ceil: 100 },
    { name: "db.valkey.ops_per_sec", base: 11200, amplitude: 4500, floor: 100 },
    { name: "db.valkey.evicted_keys", base: 12, amplitude: 40, floor: 0 },
    { name: "db.valkey.total_keys", base: 410000, amplitude: 25000, trend: 3 },
    { name: "db.valkey.cluster_slots_ok", base: 16384, amplitude: 0, floor: 0 },
    { name: "db.valkey.cluster_slots_fail", base: 0, amplitude: 0, floor: 0 },
    { name: "db.valkey.fragmentation_ratio", base: 1.02, amplitude: 0.1, floor: 1 },
    { name: "db.valkey.valkey_modules", base: 3, amplitude: 0, floor: 0 },
  ],
};

export function getMockCacheMetrics(
  instanceId: string,
  cacheType: string,
  from: Date,
  to: Date,
  stepSeconds: number,
): MockMetricPoint[] {
  const defs = CACHE_METRIC_DEFS[cacheType] || CACHE_METRIC_DEFS.redis;
  const rangeMs = to.getTime() - from.getTime();
  const points = Math.min(Math.floor(rangeMs / (stepSeconds * 1000)), 500);
  
  const allPoints: MockMetricPoint[] = [];
  for (const def of defs) {
    const series = generateMetricSeries(def.name, instanceId, points, stepSeconds * 1000, def.base, def.amplitude, {
      floor: def.floor,
      ceil: def.ceil,
      spikeChance: def.spikeChance,
    });
    allPoints.push(...series);
  }
  return allPoints;
}

export interface MockRedisSlowlogEntry {
  id: number;
  timestamp: string;
  command: string;
  args: string;
  durationUs: number;
  clientAddr: string;
}

export const MOCK_REDIS_SLOWLOG: MockRedisSlowlogEntry[] = [
  { id: 1452, timestamp: new Date(Date.now() - 30000).toISOString(), command: "KEYS", args: "session:*", durationUs: 45230, clientAddr: "10.0.1.15:52341" },
  { id: 1451, timestamp: new Date(Date.now() - 90000).toISOString(), command: "SORT", args: "leaderboard BY score_* GET # STORE temp_sorted", durationUs: 128400, clientAddr: "10.0.1.22:38192" },
  { id: 1450, timestamp: new Date(Date.now() - 180000).toISOString(), command: "SMEMBERS", args: "user_permissions:admin", durationUs: 89200, clientAddr: "10.0.1.15:52342" },
  { id: 1449, timestamp: new Date(Date.now() - 300000).toISOString(), command: "HGETALL", args: "product_catalog:full", durationUs: 234500, clientAddr: "10.0.2.10:42150" },
  { id: 1448, timestamp: new Date(Date.now() - 600000).toISOString(), command: "LRANGE", args: "notification_queue 0 -1", durationUs: 67800, clientAddr: "10.0.1.30:51200" },
];
