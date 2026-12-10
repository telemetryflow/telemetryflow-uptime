import type { AiContextDef } from "./types";

export const cacheContexts = [
  // navIcon differs from the icon→i-mdi-* derivation (kept from the legacy getContextIcon map).
  { contextType: "cache-monitoring-inventory", module: "cache", label: "Cache Inventory", icon: "mdi:database-cog", navIcon: "i-mdi-database-outline", description: "Analyze cache fleet composition, health, and monitoring coverage across Redis, Memcache, and Valkey instances", enabled: true },
  { contextType: "cache-monitoring-redis", module: "cache", label: "Redis Monitoring", icon: "mdi:database", description: "Analyze Redis cache performance: hit/miss ratios, memory usage, eviction policies, connected clients, and slowlog entries", enabled: true },
  { contextType: "cache-monitoring-memcache", module: "cache", label: "Memcache Monitoring", icon: "mdi:database", description: "Analyze Memcached performance: cache efficiency, memory utilization, eviction rates, connection counts, and item distribution", enabled: true },
  { contextType: "cache-monitoring-valkey", module: "cache", label: "Valkey Monitoring", icon: "mdi:database", description: "Analyze Valkey cache performance: hit ratios, memory fragmentation, replication lag, command stats, and cluster health", enabled: true },
] as const satisfies readonly AiContextDef[];
