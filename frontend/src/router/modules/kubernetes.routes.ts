import type { RouteRecordRaw } from "vue-router";

export const kubernetesRoutes: RouteRecordRaw[] = [
  {
    path: "signals/kubernetes/clusters",
    name: "K8sClusters",
    component: () => import("@/views/monitoring/kubernetes/clusters.vue"),
    meta: { title: "K8S Clusters", icon: "carbon:network-enterprise" },
  },
  {
    path: "signals/kubernetes/overview",
    name: "K8sOverview",
    component: () => import("@/views/monitoring/kubernetes/overview.vue"),
    meta: { title: "K8S Overview", icon: "carbon:globe" },
  },
  {
    path: "signals/kubernetes/namespace",
    name: "K8sNamespace",
    component: () => import("@/views/monitoring/kubernetes/namespace.vue"),
    meta: { title: "K8S Namespace", icon: "carbon:box" },
  },
  {
    path: "signals/kubernetes/nodes",
    name: "K8sNodes",
    component: () => import("@/views/monitoring/kubernetes/nodes.vue"),
    meta: { title: "K8S Nodes", icon: "carbon:bare-metal-server" },
  },
  {
    path: "signals/kubernetes/pods",
    name: "K8sPods",
    component: () => import("@/views/monitoring/kubernetes/pods.vue"),
    meta: { title: "K8S Pods", icon: "carbon:container-software" },
  },
  {
    path: "signals/kubernetes/deployment",
    name: "K8sDeployment",
    component: () => import("@/views/monitoring/kubernetes/deployment.vue"),
    meta: { title: "K8S Deployment", icon: "carbon:deployment-pattern" },
  },
  {
    path: "signals/kubernetes/pv",
    name: "K8sPV",
    component: () => import("@/views/monitoring/kubernetes/pv.vue"),
    meta: { title: "K8S Persistent Volumes", icon: "carbon:data-volume" },
  },
  {
    path: "signals/kubernetes/services",
    name: "K8sServices",
    component: () => import("@/views/monitoring/kubernetes/services.vue"),
    meta: { title: "K8S Services", icon: "carbon:network-3" },
  },
  {
    path: "signals/kubernetes/endpoints",
    name: "K8sEndpoints",
    component: () => import("@/views/monitoring/kubernetes/endpoints.vue"),
    meta: { title: "K8S Endpoints", icon: "carbon:connect" },
  },
  {
    path: "signals/kubernetes/ingress",
    name: "K8sIngress",
    component: () => import("@/views/monitoring/kubernetes/ingress.vue"),
    meta: { title: "K8S Ingress", icon: "carbon:traffic-flow" },
  },
  {
    path: "signals/kubernetes/gateways",
    name: "K8sGateways",
    component: () => import("@/views/monitoring/kubernetes/gateways.vue"),
    meta: { title: "K8S Gateway API", icon: "carbon:gateway" },
  },
  {
    path: "signals/kubernetes/api-server",
    name: "K8sApiServer",
    component: () => import("@/views/monitoring/kubernetes/api-server.vue"),
    meta: { title: "K8S API Server", icon: "carbon:api" },
  },
  {
    path: "signals/kubernetes/coredns",
    name: "K8sCoreDns",
    component: () => import("@/views/monitoring/kubernetes/coredns.vue"),
    meta: { title: "K8S CoreDNS", icon: "carbon:dns-services" },
  },

  // HPA / VPA — Horizontal & Vertical Pod Autoscaler monitoring
  {
    path: "signals/kubernetes/hpa-vpa",
    name: "K8sHpaVpa",
    component: () => import("@/views/monitoring/kubernetes/hpa-vpa.vue"),
    meta: { title: "K8S HPA / VPA", icon: "carbon:meter" },
  },
  {
    path: "signals/kubernetes/cluster-events",
    name: "K8sClusterEvents",
    component: () => import("@/views/monitoring/kubernetes/cluster-events.vue"),
    meta: { title: "K8S Cluster Events", icon: "carbon:list" },
  },
  {
    path: "signals/kubernetes/topology",
    name: "K8sTopology",
    component: () => import("@/views/monitoring/kubernetes/topology.vue"),
    meta: { title: "K8S Topology Explorer", icon: "carbon:network-4" },
  },
  {
    path: "signals/kubernetes/traffic",
    name: "K8sTraffic",
    component: () => import("@/views/monitoring/kubernetes/traffic.vue"),
    meta: { title: "K8S Traffic Analysis", icon: "carbon:flow" },
  },
  {
    path: "signals/kubernetes/resource-topology",
    name: "K8sResourceTopology",
    component: () => import("@/views/monitoring/kubernetes/resource-topology.vue"),
    meta: { title: "K8S Resource Topology", icon: "carbon:node" },
  },
  {
    path: "signals/kubernetes/service-traffic-map",
    name: "K8sServiceTrafficMap",
    component: () => import("@/views/monitoring/kubernetes/service-traffic-map.vue"),
    meta: { title: "K8S Service Traffic Map", icon: "carbon:network-3" },
  },
  {
    path: "signals/kubernetes/network-policy",
    name: "K8sNetworkPolicy",
    component: () => import("@/views/monitoring/kubernetes/network-policy.vue"),
    meta: { title: "K8S Network Policy", icon: "carbon:locked" },
  },
  {
    path: "signals/kubernetes/helm-releases",
    name: "K8sHelmReleases",
    component: () => import("@/views/monitoring/kubernetes/helm-releases.vue"),
    meta: { title: "K8S Helm Releases", icon: "carbon:cube" },
  },
];
