import type { RouteRecordRaw } from "vue-router";

// RUM (Real User Monitoring) — Wave 6 frontend (Overview + Sessions).
// Lives under /signals/rum/*. View files under src/views/rum/.
// Guarded by `rum:read` (Viewer+). Consumes the Wave-4 read API (/api/v2/rum).
export const rumRoutes: RouteRecordRaw[] = [
  {
    path: "signals/rum",
    name: "RumOverview",
    component: () => import("@/views/rum/index.vue"),
    meta: {
      title: "RUM Overview",
      icon: "carbon:user-activity",
      requiredPermissions: ["rum:read"],
    },
  },
  {
    // Sessions list declared BEFORE the :sessionId detail so "sessions" is a
    // dedicated page, not captured as a session id.
    path: "signals/rum/sessions",
    name: "RumSessions",
    component: () => import("@/views/rum/sessions/index.vue"),
    meta: {
      title: "RUM Sessions",
      icon: "carbon:user-multiple",
      requiredPermissions: ["rum:read"],
    },
  },
  {
    path: "signals/rum/performance",
    name: "RumPerformance",
    component: () => import("@/views/rum/performance/index.vue"),
    meta: {
      title: "RUM Performance",
      icon: "carbon:meter",
      requiredPermissions: ["rum:read"],
    },
  },
  {
    path: "signals/rum/errors",
    name: "RumErrors",
    component: () => import("@/views/rum/errors/index.vue"),
    meta: {
      title: "RUM Errors",
      icon: "carbon:warning-alt",
      requiredPermissions: ["rum:read"],
    },
  },
  {
    path: "signals/rum/resources",
    name: "RumResources",
    component: () => import("@/views/rum/resources/index.vue"),
    meta: {
      title: "RUM Resources",
      icon: "carbon:data-table",
      requiredPermissions: ["rum:read"],
    },
  },
  {
    path: "signals/rum/sessions/:sessionId",
    name: "RumSessionDetail",
    component: () => import("@/views/rum/sessions/detail.vue"),
    meta: {
      title: "RUM Session Detail",
      icon: "carbon:user-profile",
      requiredPermissions: ["rum:read"],
    },
  },
];
