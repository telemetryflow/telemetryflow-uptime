import type { RouteRecordRaw } from "vue-router";

export const cacheMonitoringRoutes: RouteRecordRaw[] = [
  {
    path: "signals/cache/inventory",
    name: "CacheInventory",
    component: () => import("@/views/monitoring/cache/inventory/index.vue"),
    meta: { title: "Cache Inventory", icon: "carbon:inventory-management" },
  },
  {
    path: "signals/cache/redis",
    name: "CacheRedisOverview",
    component: () => import("@/views/monitoring/cache/redis/OverviewView.vue"),
    meta: { title: "Redis Monitoring", icon: "simple-icons:redis" },
  },
  {
    path: "signals/cache/memcache",
    name: "CacheMemcacheOverview",
    component: () => import("@/views/monitoring/cache/memcache/OverviewView.vue"),
    meta: { title: "Memcache Monitoring", icon: "carbon:cache" },
  },
  {
    path: "signals/cache/valkey",
    name: "CacheValkeyOverview",
    component: () => import("@/views/monitoring/cache/valkey/OverviewView.vue"),
    meta: { title: "Valkey Monitoring", icon: "carbon:cache" },
  },
  // Instance detail is now a RIGHT-PANEL drawer on the engine overview. The old
  // per-instance detail PAGE routes are kept (deep-link URLs stay alive) but
  // redirect to the overview with ?instance=<id>, which auto-opens the panel.
  {
    path: "signals/cache/redis/:id",
    name: "CacheRedisDetail",
    redirect: (to) => ({ name: "CacheRedisOverview", query: { instance: String(to.params.id) } }),
  },
  {
    path: "signals/cache/memcache/:id",
    name: "CacheMemcacheDetail",
    redirect: (to) => ({ name: "CacheMemcacheOverview", query: { instance: String(to.params.id) } }),
  },
  {
    path: "signals/cache/valkey/:id",
    name: "CacheValkeyDetail",
    redirect: (to) => ({ name: "CacheValkeyOverview", query: { instance: String(to.params.id) } }),
  },
];
