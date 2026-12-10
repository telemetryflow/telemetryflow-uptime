import { Injectable, Logger } from '@nestjs/common';

import { ClickHouseService } from '@/shared/clickhouse/clickhouse.service';
import {
  Topology,
  TopologyEdge,
  TopologyNode,
} from '../../../domain/model/TopologyTypes';

export interface SnapshotHeader {
  snapshotId: string;
  clusterId: string;
  organizationId: string;
  tenantId: string;
  builtAt: string; // ISO-8601
  viewMode: string;
  nodeCount: number;
  edgeCount: number;
  summaryMode: boolean;
}

interface NodeRow {
  node_id: string;
  kind: string;
  namespace: string;
  name: string;
  status: string;
  data: string;
  relationships: string;
}

interface EdgeRow {
  edge_id: string;
  source_id: string;
  target_id: string;
  type: string;
  policy_effect: string;
  label: string;
}

/** Convert an ISO-8601 string to the ClickHouse DateTime64 literal form. */
function chDateTime(iso: string): string {
  return iso.replace('T', ' ').replace('Z', '');
}

/**
 * ClickHouse persistence for the bi-temporal topology graph. Writes go through
 * async_insert; reads are parameterized and wrap datetime bounds with
 * parseDateTime64BestEffort. A ClickHouse failure is logged, never thrown to
 * the agent (ingestion), and returns empty for reads.
 */
@Injectable()
export class TopologyRepository {
  private readonly logger = new Logger(TopologyRepository.name);

  constructor(private readonly clickHouse: ClickHouseService) {}

  private get db(): string {
    return this.clickHouse.getDatabase();
  }

  async persist(
    header: SnapshotHeader,
    topology: Topology,
  ): Promise<boolean> {
    const builtAt = chDateTime(header.builtAt);
    const client = this.clickHouse.getClient();
    const settings = { async_insert: 1, wait_for_async_insert: 1 } as const;

    try {
      await client.insert({
        table: `${this.db}.db_k8s_topology_snapshots`,
        values: [
          {
            snapshot_id: header.snapshotId,
            cluster_id: header.clusterId,
            organization_id: header.organizationId,
            tenant_id: header.tenantId,
            built_at: builtAt,
            view_mode: header.viewMode,
            node_count: header.nodeCount,
            edge_count: header.edgeCount,
            summary_mode: header.summaryMode ? 1 : 0,
          },
        ],
        format: 'JSONEachRow',
        clickhouse_settings: settings,
      });

      if (topology.nodes.length) {
        await client.insert({
          table: `${this.db}.db_k8s_topology_nodes`,
          values: topology.nodes.map((n) => ({
            snapshot_id: header.snapshotId,
            node_id: n.id,
            cluster_id: header.clusterId,
            organization_id: header.organizationId,
            built_at: builtAt,
            kind: n.kind,
            namespace: n.namespace,
            name: n.name,
            status: n.status,
            data: JSON.stringify(n.data ?? {}),
            relationships: JSON.stringify(n.relationships ?? {}),
          })),
          format: 'JSONEachRow',
          clickhouse_settings: settings,
        });
      }

      if (topology.edges.length) {
        await client.insert({
          table: `${this.db}.db_k8s_topology_edges`,
          values: topology.edges.map((e) => ({
            snapshot_id: header.snapshotId,
            edge_id: e.id,
            cluster_id: header.clusterId,
            organization_id: header.organizationId,
            built_at: builtAt,
            source_id: e.source,
            target_id: e.target,
            type: e.type,
            policy_effect: e.policyEffect ?? '',
            label: e.label ?? '',
          })),
          format: 'JSONEachRow',
          clickhouse_settings: settings,
        });
      }
      return true;
    } catch (err: any) {
      this.logger.error(`topology snapshot persist failed: ${err?.message}`);
      return false;
    }
  }

  /**
   * Newest snapshot header for a cluster with built_at <= asOf (or latest when
   * asOf is omitted). Returns null when none exist.
   */
  async findSnapshot(
    organizationId: string,
    clusterId: string,
    asOf?: string,
  ): Promise<SnapshotHeader | null> {
    const asOfClause = asOf
      ? 'AND built_at <= parseDateTime64BestEffort({asOf:String}, 3)'
      : '';
    const sql = `
      SELECT snapshot_id, cluster_id, organization_id, tenant_id,
             toString(built_at) AS built_at, view_mode,
             node_count, edge_count, summary_mode
        FROM ${this.db}.db_k8s_topology_snapshots
       WHERE organization_id = {orgId:String}
         AND cluster_id = {clusterId:String}
         ${asOfClause}
       ORDER BY built_at DESC
       LIMIT 1`;
    try {
      const result = await this.clickHouse.getClient().query({
        query: sql,
        query_params: { orgId: organizationId, clusterId, asOf: asOf ?? '' },
        format: 'JSONEachRow',
      });
      const rows = await result.json<any>();
      if (!rows.length) return null;
      const r = rows[0];
      return {
        snapshotId: r.snapshot_id,
        clusterId: r.cluster_id,
        organizationId: r.organization_id,
        tenantId: r.tenant_id,
        builtAt: r.built_at,
        viewMode: r.view_mode,
        nodeCount: Number(r.node_count),
        edgeCount: Number(r.edge_count),
        summaryMode: Number(r.summary_mode) === 1,
      };
    } catch (err: any) {
      this.logger.error(`findSnapshot failed: ${err?.message}`);
      return null;
    }
  }

  async getNodes(
    organizationId: string,
    snapshotId: string,
    namespaces?: string[],
  ): Promise<TopologyNode[]> {
    const nsClause =
      namespaces && namespaces.length
        ? 'AND namespace IN {namespaces:Array(String)}'
        : '';
    const sql = `
      SELECT node_id, kind, namespace, name, status, data, relationships
        FROM ${this.db}.db_k8s_topology_nodes
       WHERE organization_id = {orgId:String}
         AND snapshot_id = {snapshotId:String}
         ${nsClause}
       LIMIT 100000`;
    try {
      const result = await this.clickHouse.getClient().query({
        query: sql,
        query_params: {
          orgId: organizationId,
          snapshotId,
          namespaces: namespaces ?? [],
        },
        format: 'JSONEachRow',
      });
      const rows = await result.json<NodeRow>();
      return rows.map((r) => ({
        id: r.node_id,
        kind: r.kind,
        namespace: r.namespace,
        name: r.name,
        status: r.status as TopologyNode['status'],
        data: safeParse(r.data, {}),
        relationships: safeParse(r.relationships, undefined),
      }));
    } catch (err: any) {
      this.logger.error(`getNodes failed: ${err?.message}`);
      return [];
    }
  }

  async getEdges(
    organizationId: string,
    snapshotId: string,
    policyEffect?: string,
  ): Promise<TopologyEdge[]> {
    const peClause = policyEffect
      ? 'AND policy_effect = {policyEffect:String}'
      : '';
    const sql = `
      SELECT edge_id, source_id, target_id, type, policy_effect, label
        FROM ${this.db}.db_k8s_topology_edges
       WHERE organization_id = {orgId:String}
         AND snapshot_id = {snapshotId:String}
         ${peClause}
       LIMIT 200000`;
    try {
      const result = await this.clickHouse.getClient().query({
        query: sql,
        query_params: {
          orgId: organizationId,
          snapshotId,
          policyEffect: policyEffect ?? '',
        },
        format: 'JSONEachRow',
      });
      const rows = await result.json<EdgeRow>();
      return rows.map((r) => ({
        id: r.edge_id,
        source: r.source_id,
        target: r.target_id,
        type: r.type as TopologyEdge['type'],
        policyEffect: (r.policy_effect || '') as TopologyEdge['policyEffect'],
        label: r.label || undefined,
      }));
    } catch (err: any) {
      this.logger.error(`getEdges failed: ${err?.message}`);
      return [];
    }
  }
}

function safeParse<T>(raw: string, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
