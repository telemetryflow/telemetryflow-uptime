import type { RouteRecordRaw } from "vue-router";

// Cardinality Explorer — unified cardinality observability (Wave 3, read-only).
// Lives under /signals/cardinality (a signals sub-feature). View files under
// src/views/cardinality/. Guarded by `cardinality:read` (Viewer+).
export const cardinalityRoutes: RouteRecordRaw[] = [
  {
    path: "signals/cardinality",
    name: "CardinalityExplorer",
    component: () => import("@/views/cardinality/index.vue"),
    meta: {
      title: "Cardinality Explorer",
      icon: "carbon:chart-histogram",
      requiredPermissions: ["cardinality:read"],
    },
  },
];
