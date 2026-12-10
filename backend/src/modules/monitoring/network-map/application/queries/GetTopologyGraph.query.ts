/**
 * GetTopologyGraphQuery — the L2/L3 discovered topology as nodes + edges for the
 * TfoNodeGraph. Nodes from network_map_nodes; edges from the bi-temporal
 * network_topology_edges (open edges only), enriched with the latest interface
 * utilization from db_network_interface_metrics_1m. Org-scoped.
 */
export class GetTopologyGraphQuery {
  constructor(
    public readonly organizationId: string,
    /** Optional ISO timestamp to replay "as-of" (defaults to now = open edges). */
    public readonly asOf?: string,
  ) {}
}
