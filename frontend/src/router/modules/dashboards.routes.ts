import type { RouteRecordRaw } from "vue-router";

export const dashboardsRoutes: RouteRecordRaw[] = [
  {
    path: "visualize/dashboard",
    name: "Dashboards",
    component: () => import("@/views/dashboards/index.vue"),
    meta: { title: "Dashboards", icon: "i-carbon-dashboard" },
  },
  {
    path: "visualize/dashboard/builder",
    name: "DashboardBuilder",
    component: () => import("@/views/dashboards/builder.vue"),
    meta: { title: "Dashboard Builder", hidden: true },
  },
  {
    path: "visualize/dashboard/:id",
    name: "DashboardView",
    component: () => import("@/views/dashboards/view.vue"),
    meta: { title: "Dashboard", hidden: true },
  },
];
