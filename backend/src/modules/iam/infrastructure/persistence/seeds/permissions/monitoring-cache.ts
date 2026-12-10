/**
 * Cache monitoring permission definitions.
 *
 * Covers: Redis, Memcache, Valkey.
 */

import type { PermissionDef } from "./core-iam";

export const monitoringCachePermissions: PermissionDef[] = [
  // Cache Monitoring - Redis
  {
    name: "monitoring:cache-redis:read",
    description: "View Redis cache monitoring",
    resource: "monitoring:cache-redis",
    action: "read",
  },
  {
    name: "monitoring:cache-redis:write",
    description: "Configure Redis cache monitoring",
    resource: "monitoring:cache-redis",
    action: "write",
  },
  {
    name: "monitoring:cache-redis:delete",
    description: "Delete Redis cache instances",
    resource: "monitoring:cache-redis",
    action: "delete",
  },

  // Cache Monitoring - Memcache
  {
    name: "monitoring:cache-memcache:read",
    description: "View Memcache monitoring",
    resource: "monitoring:cache-memcache",
    action: "read",
  },
  {
    name: "monitoring:cache-memcache:write",
    description: "Configure Memcache monitoring",
    resource: "monitoring:cache-memcache",
    action: "write",
  },
  {
    name: "monitoring:cache-memcache:delete",
    description: "Delete Memcache instances",
    resource: "monitoring:cache-memcache",
    action: "delete",
  },

  // Cache Monitoring - Valkey
  {
    name: "monitoring:cache-valkey:read",
    description: "View Valkey cache monitoring",
    resource: "monitoring:cache-valkey",
    action: "read",
  },
  {
    name: "monitoring:cache-valkey:write",
    description: "Configure Valkey cache monitoring",
    resource: "monitoring:cache-valkey",
    action: "write",
  },
  {
    name: "monitoring:cache-valkey:delete",
    description: "Delete Valkey cache instances",
    resource: "monitoring:cache-valkey",
    action: "delete",
  },
];
