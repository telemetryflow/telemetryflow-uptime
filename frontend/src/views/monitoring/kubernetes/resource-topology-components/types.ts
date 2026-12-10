// Shared row shape for the Resource Topology page + detail drawer.
export interface ResourceWorkloadRow {
  id: string;
  node: string; // workload name
  namespace: string;
  kind: string;
  status: "healthy" | "degraded" | "unhealthy";
  cpuRequests: number; // millicores
  cpuLimits: number;
  memRequests: number; // Mi
  memLimits: number;
  podCount: number;
  utilization: number; // %
}
