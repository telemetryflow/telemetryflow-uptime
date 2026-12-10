import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { Injectable, Logger } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import { GetTopologyGraphQuery } from "../queries/GetTopologyGraph.query";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";

export interface TopologyGraphNode {
  id: string;
  label: string;
  kind: string;
  status: string;
  meta: { label: string; value: string }[];
}
export interface TopologyGraphEdge {
  source: string;
  target: string;
  discovery: string;
  status: string;
  utilization?: number;
  linkSpeedBps?: number;
  meta: { label: string; value: string }[];
}
export interface TopologyGraphResponse {
  nodes: TopologyGraphNode[];
  edges: TopologyGraphEdge[];
  meta: { nodeCount: number; edgeCount: number; asOf: string | null };
}

/**
 * Builds the discovered L2/L3 topology graph (nodes + open bi-temporal edges),
 * enriching each edge with the latest interface utilization from ClickHouse.
 * Real ingestion only — returns empty arrays until the topology/SNMP collectors
 * register nodes/edges/metrics. Never throws on a ClickHouse miss.
 */
@Injectable()
@QueryHandler(GetTopologyGraphQuery)
export class GetTopologyGraphHandler
  implements IQueryHandler<GetTopologyGraphQuery>
{
  private readonly logger = new Logger(GetTopologyGraphHandler.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly clickhouse: ClickHouseService,
  ) {}

  async execute(query: GetTopologyGraphQuery): Promise<TopologyGraphResponse> {
    const { organizationId, asOf } = query;

    // ── Nodes (network_map_nodes) ────────────────────────────────────────────
    const nodeRows: any[] = await this.dataSource.query(
      `SELECT id, name, type, status, ip_address, hostname, region
         FROM network_map_nodes
        WHERE organization_id = $1 AND deleted_at IS NULL`,
      [organizationId],
    );
    const nodes: TopologyGraphNode[] = nodeRows.map((n) => ({
      id: n.id,
      label: n.name,
      kind: n.type,
      status: n.status,
      meta: [
        { label: "IP", value: n.ip_address ?? "—" },
        { label: "Hostname", value: n.hostname ?? "—" },
        { label: "Type", value: n.type },
        { label: "Region", value: n.region ?? "—" },
      ],
    }));

    // ── Edges (network_topology_edges — open, or as-of window) ────────────────
    const edgeRows: any[] = asOf
      ? await this.dataSource.query(
          `SELECT id, src_device_id, dst_device_id, src_if_index, dst_if_index,
                  discovery, status, link_speed_bps
             FROM network_topology_edges
            WHERE organization_id = $1 AND deleted_at IS NULL
              AND valid_from <= $2 AND (valid_to IS NULL OR valid_to > $2)`,
          [organizationId, asOf],
        )
      : await this.dataSource.query(
          `SELECT id, src_device_id, dst_device_id, src_if_index, dst_if_index,
                  discovery, status, link_speed_bps
             FROM network_topology_edges
            WHERE organization_id = $1 AND deleted_at IS NULL AND valid_to IS NULL`,
          [organizationId],
        );

    // ── Utilization enrichment (db_network_interface_metrics_1m) ──────────────
    const utilByKey = edgeRows.length
      ? await this.fetchUtilization(organizationId)
      : new Map<string, number>();

    const edges: TopologyGraphEdge[] = edgeRows.map((e) => {
      const util = utilByKey.get(`${e.src_device_id}:${e.src_if_index ?? ""}`);
      const meta = [
        { label: "Discovery", value: String(e.discovery).toUpperCase() },
        { label: "Status", value: e.status },
        ...(e.link_speed_bps
          ? [{ label: "Link speed", value: `${Number(e.link_speed_bps) / 1e9} Gbps` }]
          : []),
        ...(util != null ? [{ label: "Utilization", value: `${util.toFixed(0)}%` }] : []),
      ];
      return {
        source: e.src_device_id,
        target: e.dst_device_id,
        discovery: e.discovery,
        status: e.status,
        utilization: util,
        linkSpeedBps: e.link_speed_bps ? Number(e.link_speed_bps) : undefined,
        meta,
      };
    });

    return {
      nodes,
      edges,
      meta: { nodeCount: nodes.length, edgeCount: edges.length, asOf: asOf ?? null },
    };
  }

  /** Latest 15-min interface utilization per (device_id, if_index). Best-effort. */
  private async fetchUtilization(
    organizationId: string,
  ): Promise<Map<string, number>> {
    const map = new Map<string, number>();
    try {
      const db = this.clickhouse.getDatabase();
      const result = await this.clickhouse.getClient().query({
        query: `
          SELECT device_id,
                 if_index,
                 greatest(avgMerge(in_util_avg), avgMerge(out_util_avg)) AS util
          FROM ${db}.db_network_interface_metrics_1m
          WHERE organization_id = {orgId:String}
            AND minute >= now64(3) - INTERVAL 15 MINUTE
          GROUP BY device_id, if_index`,
        query_params: { orgId: organizationId },
        format: "JSONEachRow",
      });
      const rows = (await result.json()) as {
        device_id: string;
        if_index: number;
        util: number;
      }[];
      for (const r of rows) {
        map.set(`${r.device_id}:${r.if_index}`, Number(r.util));
      }
    } catch (err) {
      this.logger.warn(
        `topology utilization enrichment skipped: ${(err as Error).message}`,
      );
    }
    return map;
  }
}
