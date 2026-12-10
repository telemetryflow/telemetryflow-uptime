import type { AiContextDef } from "./types";

// Kubernetes badge labels use "K8S …"; the left-nav uses "K8s …" → navLabel.
export const kubernetesContexts = [
  { contextType: "kubernetes-overview", module: "kubernetes", label: "K8S Overview", navLabel: "K8s Overview", icon: "mdi:kubernetes", description: "Cluster-wide health and resource summary", enabled: true },
  { contextType: "kubernetes-clusters", module: "kubernetes", label: "K8S Clusters", navLabel: "K8s Clusters", icon: "mdi:server-network", description: "Analyze cluster inventory and status", enabled: true },
  { contextType: "kubernetes-namespaces", module: "kubernetes", label: "K8S Namespaces", navLabel: "K8s Namespaces", icon: "mdi:folder-network", description: "Analyze namespace resource usage", enabled: true },
  { contextType: "kubernetes-nodes", module: "kubernetes", label: "K8S Nodes", navLabel: "K8s Nodes", icon: "mdi:desktop-tower", description: "Analyze node health and capacity", enabled: true },
  { contextType: "kubernetes-pods", module: "kubernetes", label: "K8S Pods", navLabel: "K8s Pods", icon: "mdi:cube-outline", description: "Analyze pod health and restarts", enabled: true },
  { contextType: "kubernetes-deployments", module: "kubernetes", label: "K8S Deployments", navLabel: "K8s Deployments", icon: "mdi:rocket-launch", description: "Analyze deployment status and rollouts", enabled: true },
  { contextType: "kubernetes-pv", module: "kubernetes", label: "K8S Persistent Volumes", navLabel: "K8s Persistent Volumes", icon: "mdi:database", description: "Analyze persistent volume claims and capacity", enabled: true },
  { contextType: "kubernetes-api-server", module: "kubernetes", label: "K8S API Server", navLabel: "K8s API Server", icon: "mdi:api", description: "Analyze Kubernetes API server metrics and health", enabled: true },
  { contextType: "kubernetes-coredns", module: "kubernetes", label: "K8S CoreDNS", navLabel: "K8s CoreDNS", icon: "mdi:dns", description: "Analyze CoreDNS performance and query patterns", enabled: true },
  { contextType: "kubernetes-hpa-vpa", module: "kubernetes", label: "K8S HPA / VPA", navLabel: "K8s HPA / VPA", icon: "mdi:arrow-expand-vertical", description: "Analyze horizontal/vertical pod autoscaler behavior, scaling events, and resource recommendations", enabled: true, aliases: "hpa vpa autoscaler autoscaling horizontal vertical" },
  { contextType: "kubernetes-events", module: "kubernetes", label: "K8S Events", navLabel: "K8s Events", icon: "mdi:calendar-alert", description: "Analyze cluster events, warnings, and their frequency across namespaces", enabled: true },
  { contextType: "kubernetes-services", module: "kubernetes", label: "K8S Services", navLabel: "K8s Services", icon: "mdi:lan-connect", description: "Analyze Kubernetes services, selectors, and endpoint readiness", enabled: true },
  { contextType: "kubernetes-endpoints", module: "kubernetes", label: "K8S Endpoints", navLabel: "K8s Endpoints", icon: "mdi:connection", description: "Analyze service endpoints and backing pod availability", enabled: true },
  { contextType: "kubernetes-ingress", module: "kubernetes", label: "K8S Ingress", navLabel: "K8s Ingress", icon: "mdi:call-split", description: "Analyze ingress routing, hosts, TLS, and backend health", enabled: true },
  { contextType: "kubernetes-topology", module: "kubernetes", label: "K8S Topology Explorer", navLabel: "K8s Topology Explorer", icon: "mdi:graph-outline", description: "Analyze cluster resource topology and relationships", enabled: true },
  { contextType: "kubernetes-resource-topology", module: "kubernetes", label: "K8S Resource Topology", navLabel: "K8s Resource Topology", icon: "mdi:graph", description: "Analyze workload-to-resource topology and dependencies", enabled: true },
  { contextType: "kubernetes-service-traffic-map", module: "kubernetes", label: "K8S Service Traffic Map", navLabel: "K8s Service Traffic Map", icon: "mdi:transit-connection-variant", description: "Analyze inter-service traffic flow and communication patterns", enabled: true },
  { contextType: "kubernetes-traffic", module: "kubernetes", label: "K8S Traffic Analysis", navLabel: "K8s Traffic Analysis", icon: "mdi:swap-horizontal", description: "Analyze network traffic volume, latency, and errors between workloads", enabled: true },
  { contextType: "kubernetes-network-policy", module: "kubernetes", label: "K8S Network Policy", navLabel: "K8s Network Policy", icon: "mdi:shield-lock-outline", description: "Analyze network policy coverage, isolation, and allowed flows", enabled: true },
  { contextType: "kubernetes-helm-releases", module: "kubernetes", label: "K8S Helm Releases", navLabel: "K8s Helm Releases", icon: "mdi:ship-wheel", description: "Analyze Helm release status, revisions, and drift", enabled: true },
] as const satisfies readonly AiContextDef[];
