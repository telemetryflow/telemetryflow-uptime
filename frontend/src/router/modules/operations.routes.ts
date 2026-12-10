import type { RouteRecordRaw } from "vue-router";

export const operationsRoutes: RouteRecordRaw[] = [
  {
    path: "operations/incidents",
    name: "Incidents",
    component: () => import("@/views/operations/incidents/index.vue"),
    meta: { title: "Incidents", icon: "i-carbon-warning" },
  },
  {
    path: "operations/flares",
    name: "OperationsFlares",
    component: () => import("@/views/operations/flares/index.vue"),
    meta: { title: "Flares", icon: "i-carbon-data-vis-1" },
  },
  {
    path: "operations/events",
    name: "OperationsEvents",
    component: () => import("@/views/operations/events/index.vue"),
    meta: { title: "Events", icon: "i-carbon-list" },
  },
  {
    path: "operations/postmortems",
    name: "OperationsPostmortems",
    component: () => import("@/views/operations/postmortems/index.vue"),
    meta: { title: "Postmortems", icon: "i-carbon-document" },
  },
  {
    path: "operations/postmortems/:id",
    name: "OperationsPostmortemDetail",
    component: () => import("@/views/operations/postmortems/index.vue"),
    meta: { title: "Postmortem Detail", hidden: true },
  },
  {
    path: "operations/rcas",
    name: "OperationsRcas",
    component: () => import("@/views/operations/rcas/index.vue"),
    meta: { title: "RCA Reports", icon: "i-carbon-ai-status" },
  },
  {
    path: "operations/deployments",
    name: "OperationsDeployments",
    component: () => import("@/views/operations/deployments/index.vue"),
    meta: { title: "Deployments", icon: "i-carbon-rocket" },
  },
  {
    // Must precede ":id" so "/environments" is not captured as a deployment id.
    path: "operations/deployments/environments",
    name: "OperationsDeploymentEnvironments",
    component: () => import("@/views/operations/deployments/environments.vue"),
    meta: { title: "Environments", icon: "carbon:cloud" },
  },
  {
    path: "operations/deployments/timeline",
    name: "OperationsDeploymentTimeline",
    component: () => import("@/views/operations/deployments/timeline.vue"),
    meta: { title: "Deployment Timeline", icon: "carbon:time" },
  },
  {
    path: "operations/deployments/:id",
    name: "OperationsDeploymentDetail",
    component: () => import("@/views/operations/deployments/detail.vue"),
    meta: { title: "Deployment Detail", hidden: true },
  },
  {
    path: "operations/error-tracking",
    name: "ErrorTracking",
    component: () => import("@/views/monitoring/error-tracking/index.vue"),
    meta: { title: "Error Tracking", icon: "carbon:warning-alt" },
  },
  {
    // Must precede the ":id" route so "/releases" is not captured as an issue id.
    path: "operations/error-tracking/releases",
    name: "ErrorTrackingReleases",
    component: () => import("@/views/monitoring/error-tracking/releases.vue"),
    meta: { title: "Releases", icon: "carbon:tag" },
  },
  {
    path: "operations/error-tracking/releases/:version",
    name: "ErrorTrackingReleaseDetail",
    component: () => import("@/views/monitoring/error-tracking/release-detail.vue"),
    meta: { title: "Release Detail", icon: "carbon:tag" },
  },
  {
    // Must precede ":id" so "/performance" is not captured as an issue id.
    path: "operations/error-tracking/performance",
    name: "ErrorTrackingPerformance",
    component: () => import("@/views/monitoring/error-tracking/performance.vue"),
    meta: { title: "Performance", icon: "carbon:meter" },
  },
  {
    path: "operations/error-tracking/:id",
    name: "ErrorTrackingDetail",
    component: () => import("@/views/monitoring/error-tracking/detail.vue"),
    meta: { title: "Issue Detail", icon: "carbon:warning-alt" },
  },
];
