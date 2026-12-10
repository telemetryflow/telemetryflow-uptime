/**
 * Query to fetch Kubernetes pod log lines from ClickHouse kubernetes_pod_logs table.
 *
 * Supports filtering by any combination of:
 *   namespace       → logs from all pods in that namespace
 *   podName         → logs from a specific pod (all containers)
 *   containerName   → logs from a specific container
 *   nodeName        → logs from all pods on that node
 *   deploymentName  → logs from all pods belonging to a deployment
 *   pvName          → looks up which pods mount that PV via PVC annotations (future)
 *   search          → full-text LIKE filter on log_line
 */
export class GetPodLogsQuery {
  constructor(
    public readonly clusterId: string,
    public readonly organizationId: string,
    public readonly from: Date,
    public readonly to: Date,
    public readonly limit: number = 500,
    public readonly namespace?: string,
    public readonly podName?: string,
    public readonly containerName?: string,
    public readonly nodeName?: string,
    public readonly deploymentName?: string,
    public readonly search?: string,
  ) {}
}
