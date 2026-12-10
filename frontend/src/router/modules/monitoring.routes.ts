import type { RouteRecordRaw } from "vue-router";

export const monitoringRoutes: RouteRecordRaw[] = [
  {
    path: "signals/infra/overview",
    name: "MonitoringOverview",
    component: () => import("@/views/monitoring/infra/overview.vue"),
    meta: { title: "Infrastructure Overview", icon: "carbon:dashboard-reference" },
  },
  {
    path: "signals/agent",
    name: "MonitoringAgent",
    component: () => import("@/views/monitoring/agent/index.vue"),
    meta: { title: "Agent Monitoring", icon: "carbon:ai-results" },
  },
  {
    path: "signals/infra/cpu",
    name: "MonitoringInfraCPU",
    component: () => import("@/views/monitoring/infra/cpu.vue"),
    meta: { title: "VM CPU Monitoring", icon: "carbon:chip" },
  },
  {
    path: "signals/infra/ram",
    name: "MonitoringInfraRAM",
    component: () => import("@/views/monitoring/infra/ram.vue"),
    meta: { title: "VM Memory Monitoring", icon: "ph:memory-fill" },
  },
  {
    path: "signals/infra/storage",
    name: "MonitoringInfraStorage",
    component: () => import("@/views/monitoring/infra/storage.vue"),
    meta: { title: "VM Storage Monitoring", icon: "carbon:data-volume" },
  },
  {
    path: "signals/infra/network",
    name: "MonitoringInfraNetwork",
    component: () => import("@/views/monitoring/infra/network.vue"),
    meta: { title: "VM Network Monitoring", icon: "carbon:network-3" },
  },
  {
    path: "signals/infra/host-map",
    name: "MonitoringInfraHostMap",
    component: () => import("@/views/monitoring/infra/host-map.vue"),
    meta: { title: "Host Map", icon: "carbon:hexagon-outline" },
  },
  {
    path: "synthetic/uptime",
    name: "UptimeMonitoring",
    component: () => import("@/views/monitoring/uptime/index.vue"),
    meta: {
      title: "Uptime",
      icon: "carbon:activity",
      requiresAuth: true,
      requiredPermissions: ["monitoring:uptime:read"],
      breadcrumbs: [
        { label: "Monitoring", path: "/signals/infra/overview" },
        { label: "Uptime", path: "/synthetic/uptime" },
      ],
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
        { label: "Monitoring", path: "/signals/infra/overview" },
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
  {
    path: "monitoring/network-map",
    name: "NetworkMap",
    component: () => import("@/views/monitoring/network-map/index.vue"),
    meta: { title: "Network Map", icon: "carbon:network-overlay" },
  },
  {
    path: "signals/apm/service-map",
    name: "ServiceMap",
    component: () => import("@/views/monitoring/service-map/index.vue"),
    meta: { title: "Service Map", icon: "carbon:flow-connection" },
  },
  {
    path: "signals/apm/service-map/dependency-graph",
    name: "ServiceMapDependencyGraph",
    component: () =>
      import("@/views/monitoring/service-map/dependency-graph.vue"),
    meta: { title: "Service Dependency Graph", icon: "carbon:network-3" },
  },
  {
    path: "signals/apm/service-intelligence",
    name: "ServiceIntelligence",
    component: () =>
      import("@/views/monitoring/service-intelligence/index.vue"),
    meta: {
      title: "Service Intelligence",
      icon: "carbon:intent-request-active",
    },
  },
];
