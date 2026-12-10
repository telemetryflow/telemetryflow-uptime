import type { RouteRecordRaw } from "vue-router";

/** TFO-Uptime — Uptime monitors + Status Pages (synthetic domain). */
export const monitoringRoutes: RouteRecordRaw[] = [
  {
    path: "synthetic/uptime",
    name: "UptimeMonitoring",
    component: () => import("@/views/monitoring/uptime/index.vue"),
    meta: {
      title: "Uptime",
      icon: "carbon:activity",
      requiresAuth: true,
      requiredPermissions: ["monitoring:uptime:read"],
      breadcrumbs: [{ label: "Uptime", path: "/synthetic/uptime" }],
    },
  },
  {
    path: "synthetic/uptime/list",
    name: "UptimeMonitorDetail",
    component: () => import("@/views/monitoring/uptime/components/MonitorList.vue"),
    meta: {
      title: "Uptime Details",
      icon: "carbon:activity",
      requiresAuth: true,
      breadcrumbs: [
        { label: "Uptime", path: "/synthetic/uptime" },
        { label: "Details", path: "" },
      ],
    },
  },
  {
    path: "synthetic/status-page",
    name: "StatusPage",
    component: () => import("@/views/monitoring/status-page/index.vue"),
    meta: { title: "Status Pages", icon: "carbon:dashboard" },
  },
];
