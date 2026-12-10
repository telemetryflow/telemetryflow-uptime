import type { RouteRecordRaw } from "vue-router";

export const alertsRoutes: RouteRecordRaw[] = [
  {
    path: "operations/alerts",
    name: "Alerts",
    component: () => import("@/views/alerts/index.vue"),
    meta: { title: "Alerts", icon: "i-carbon-warning-alt" },
  },
  {
    path: "operations/alerts/rules",
    name: "AlertRules",
    component: () => import("@/views/alerts/rules.vue"),
    meta: { title: "Alert Rules", hidden: true },
  },
  {
    path: "operations/alerts/rule-templates",
    name: "AlertRuleTemplates",
    component: () => import("@/views/alerts/rule-templates.vue"),
    meta: { title: "Rule Templates", hidden: true },
  },
];
