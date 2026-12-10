import type { RouteRecordRaw } from "vue-router";

export const reportsRoutes: RouteRecordRaw[] = [
  {
    path: "operations/report",
    name: "Reports",
    component: () => import("@/views/reports/index.vue"),
    meta: { title: "Reports", icon: "i-carbon-report" },
  },
  {
    path: "operations/report/schedules",
    name: "ReportSchedules",
    component: () => import("@/views/reports/components/ReportSchedule.vue"),
    meta: { title: "Report Schedules", icon: "i-carbon-time" },
  },
  {
    path: "operations/report/:id",
    name: "ReportDetail",
    component: () => import("@/views/reports/index.vue"),
    meta: { title: "Report Detail", hidden: true },
  },
];
