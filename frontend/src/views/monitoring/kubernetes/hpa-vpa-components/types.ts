// Shared row shape for the K8s HPA / VPA page + its detail drawer.
export interface HpaRow {
  id: string;
  name: string;
  namespace: string;
  target: string;
  metric: string;
  current: number;
  desired: number;
  min: number;
  max: number;
  lastScale: number;
  status: "ok" | "scaling" | "maxed" | "blocked";
}

// Row shape for a VerticalPodAutoscaler (VPA). Mirrors the real
// autoscaling.k8s.io/v1 VerticalPodAutoscaler spec/status surface: a targetRef
// (kind/name), an updateMode, and per-container resource recommendations
// (target + lowerBound..upperBound) for CPU and memory.
export interface VpaRow {
  id: string;
  name: string;
  namespace: string;
  // targetRef rendered as "Kind/name", e.g. "Deployment/api-gateway".
  target: string;
  updateMode: "Off" | "Initial" | "Recreate" | "Auto";
  // Recommendation target + bounds (Kubernetes resource quantity strings).
  cpuTarget: string;
  cpuLower: string;
  cpuUpper: string;
  memTarget: string;
  memLower: string;
  memUpper: string;
  lastUpdate: number;
  status: "applied" | "recommended" | "off" | "blocked";
}
