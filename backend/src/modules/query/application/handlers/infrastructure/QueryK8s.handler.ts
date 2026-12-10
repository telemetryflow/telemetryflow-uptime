import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import { NotFoundException } from "@nestjs/common";
import {
  QueryK8sClustersQuery,
  GetK8sClusterByIdQuery,
  QueryK8sNamespacesQuery,
  QueryK8sNodesQuery,
  QueryK8sPodsQuery,
  QueryK8sDeploymentsQuery,
  QueryK8sPVsQuery,
  QueryK8sPVCsQuery,
  GetK8sResourceCountsQuery,
} from "../../queries/infrastructure/QueryK8s.query";
import { K8sResourceCounts } from "../../../domain/types";
import { DEFAULT_QUERY_LIMIT } from "@/shared/dto/pagination.dto";

// Explicit column lists per K8s table (avoids SELECT *)
const CLUSTER_COLUMNS =
  "id, name, display_name, api_server_url, version, provider, region, status, node_count, pod_count, namespace_count, labels, annotations, organization_id, workspace_id, tenant_id, created_at, updated_at, deleted_at";
// Note: kubernetes_namespaces, kubernetes_nodes, kubernetes_pods do NOT have organization_id or deleted_at columns
const NAMESPACE_COLUMNS =
  "id, cluster_id, name, uid, status, labels, annotations, created_at, updated_at";
const NODE_COLUMNS =
  "id, cluster_id, name, uid, status, roles, kubernetes_version, os_image, container_runtime, cpu_capacity, memory_capacity, pod_capacity, internal_ip, labels, annotations, conditions, created_at, updated_at";
// Pod query JOINs kubernetes_namespaces + kubernetes_nodes to resolve names (avoids UUID display on frontend)
const POD_SELECT =
  "p.id, p.cluster_id, p.namespace_id, p.node_id, p.name, p.uid, p.phase, p.ip, p.qos_class, p.restart_count, p.containers, p.labels, p.annotations, p.conditions, p.created_at, p.updated_at, COALESCE(ns.name, p.namespace_id::text) AS namespace_name, COALESCE(kn.name, '') AS node_name";
// kubernetes_deployments has organization_id but no deleted_at
const DEPLOYMENT_COLUMNS =
  "id, cluster_id, namespace_id, organization_id, name, uid, replicas, ready_replicas, available_replicas, unavailable_replicas, updated_replicas, strategy, containers, labels, annotations, selector, conditions, generation, observed_generation, created_at, updated_at";
// kubernetes_persistent_volumes has organization_id but no deleted_at
const PV_COLUMNS =
  "id, cluster_id, organization_id, name, uid, capacity, access_modes, reclaim_policy, storage_class_name, volume_mode, phase, claim_ref, labels, annotations, persistent_volume_source, mount_options, node_affinity, created_at, updated_at";
// kubernetes_persistent_volume_claims has organization_id but no deleted_at
const PVC_COLUMNS =
  "id, cluster_id, namespace_id, organization_id, name, uid, access_modes, storage_class_name, volume_name, volume_mode, phase, resources, labels, annotations, selector, conditions, created_at, updated_at";

/**
 * Query K8s Clusters Handler
 * Lists Kubernetes clusters with filtering and pagination scoped to tenant context
 */
@QueryHandler(QueryK8sClustersQuery)
export class QueryK8sClustersHandler implements IQueryHandler<QueryK8sClustersQuery> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async execute(query: QueryK8sClustersQuery) {
    const { tenantContext, filter, pagination } = query;
    const page = pagination?.page || 1;
    const limit = pagination?.limit || DEFAULT_QUERY_LIMIT;
    const offset = (page - 1) * limit;

    let sql = `SELECT ${CLUSTER_COLUMNS} FROM kubernetes_clusters WHERE organization_id = $1`;
    let countSql = `SELECT COUNT(*) as total FROM kubernetes_clusters WHERE organization_id = $1`;
    const params: unknown[] = [tenantContext.organizationId];
    let paramIdx = 2;

    if (tenantContext.workspaceId) {
      sql += ` AND workspace_id = $${paramIdx}`;
      countSql += ` AND workspace_id = $${paramIdx}`;
      params.push(tenantContext.workspaceId);
      paramIdx++;
    }

    if (filter?.name) {
      sql += ` AND name ILIKE $${paramIdx}`;
      countSql += ` AND name ILIKE $${paramIdx}`;
      params.push(`%${filter.name}%`);
      paramIdx++;
    }
    if (filter?.provider) {
      sql += ` AND provider = $${paramIdx}`;
      countSql += ` AND provider = $${paramIdx}`;
      params.push(filter.provider);
      paramIdx++;
    }
    if (filter?.status) {
      sql += ` AND status = $${paramIdx}`;
      countSql += ` AND status = $${paramIdx}`;
      params.push(filter.status);
      paramIdx++;
    }
    if (filter?.region) {
      sql += ` AND region = $${paramIdx}`;
      countSql += ` AND region = $${paramIdx}`;
      params.push(filter.region);
      paramIdx++;
    }

    sql += ` AND deleted_at IS NULL ORDER BY updated_at DESC NULLS LAST LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`;
    countSql += ` AND deleted_at IS NULL`;

    const countResult = await this.dataSource.query(countSql, params);
    const total = parseInt(countResult[0]?.total || "0", 10);

    const rows = await this.dataSource.query(sql, [...params, limit, offset]);
    const totalPages = Math.ceil(total / limit);

    return {
      data: rows,
      total,
      page,
      limit,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    };
  }
}

/**
 * Get K8s Cluster By ID Handler
 * Retrieves a single Kubernetes cluster by ID scoped to tenant context
 */
@QueryHandler(GetK8sClusterByIdQuery)
export class GetK8sClusterByIdHandler implements IQueryHandler<GetK8sClusterByIdQuery> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async execute(query: GetK8sClusterByIdQuery) {
    const { tenantContext, clusterId } = query;
    const rows = await this.dataSource.query(
      `SELECT ${CLUSTER_COLUMNS} FROM kubernetes_clusters WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
      [clusterId, tenantContext.organizationId],
    );
    if (rows.length === 0) {
      throw new NotFoundException(`Kubernetes cluster ${clusterId} not found`);
    }
    return rows[0];
  }
}

/**
 * Query K8s Namespaces Handler
 * Lists Kubernetes namespaces filtered by cluster and tenant context
 */
@QueryHandler(QueryK8sNamespacesQuery)
export class QueryK8sNamespacesHandler implements IQueryHandler<QueryK8sNamespacesQuery> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async execute(query: QueryK8sNamespacesQuery) {
    const { tenantContext, filter, pagination } = query;
    const page = pagination?.page || 1;
    const limit = pagination?.limit || DEFAULT_QUERY_LIMIT;
    const offset = (page - 1) * limit;

    // kubernetes_namespaces has no organization_id column; scope via cluster ownership
    const orgSubquery = `ns.cluster_id IN (SELECT id FROM kubernetes_clusters WHERE organization_id = $2 AND deleted_at IS NULL)`;

    // Enrich with pod, deployment, service counts via LEFT JOIN subqueries
    let sql = `
      SELECT ${NAMESPACE_COLUMNS.split(", ").map((c) => `ns.${c}`).join(", ")},
        COALESCE(pc.pod_count, 0)::int        AS "podCount",
        COALESCE(dc.deploy_count, 0)::int      AS "deploymentCount",
        COALESCE(sc.svc_count, 0)::int         AS "serviceCount"
      FROM kubernetes_namespaces ns
      LEFT JOIN (
        SELECT namespace_id, COUNT(*) AS pod_count
        FROM kubernetes_pods WHERE cluster_id = $1
        GROUP BY namespace_id
      ) pc ON pc.namespace_id = ns.id
      LEFT JOIN (
        SELECT namespace_id, COUNT(*) AS deploy_count
        FROM kubernetes_deployments WHERE cluster_id = $1
        GROUP BY namespace_id
      ) dc ON dc.namespace_id = ns.id
      LEFT JOIN (
        SELECT namespace_id, COUNT(*) AS svc_count
        FROM kubernetes_services WHERE cluster_id = $1
        GROUP BY namespace_id
      ) sc ON sc.namespace_id = ns.id
      WHERE ns.cluster_id = $1 AND ${orgSubquery}`;

    let countSql = `SELECT COUNT(*) as total FROM kubernetes_namespaces ns WHERE ns.cluster_id = $1 AND ${orgSubquery}`;
    const params: unknown[] = [filter.clusterId, tenantContext.organizationId];
    let paramIdx = 3;

    if (filter?.name) {
      sql += ` AND ns.name ILIKE $${paramIdx}`;
      countSql += ` AND ns.name ILIKE $${paramIdx}`;
      params.push(`%${filter.name}%`);
      paramIdx++;
    }
    if (filter?.status) {
      sql += ` AND ns.status = $${paramIdx}`;
      countSql += ` AND ns.status = $${paramIdx}`;
      params.push(filter.status);
      paramIdx++;
    }

    sql += ` ORDER BY ns.updated_at DESC NULLS LAST LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`;

    const countResult = await this.dataSource.query(countSql, params);
    const total = parseInt(countResult[0]?.total || "0", 10);

    const rows = await this.dataSource.query(sql, [...params, limit, offset]);
    const totalPages = Math.ceil(total / limit);

    return {
      data: rows,
      total,
      page,
      limit,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    };
  }
}

/**
 * Query K8s Nodes Handler
 * Lists Kubernetes nodes filtered by cluster and tenant context
 */
@QueryHandler(QueryK8sNodesQuery)
export class QueryK8sNodesHandler implements IQueryHandler<QueryK8sNodesQuery> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async execute(query: QueryK8sNodesQuery) {
    const { tenantContext, filter, pagination } = query;
    const page = pagination?.page || 1;
    const limit = pagination?.limit || DEFAULT_QUERY_LIMIT;
    const offset = (page - 1) * limit;

    // kubernetes_nodes has no organization_id column; scope via cluster ownership
    const orgSubquery = `cluster_id IN (SELECT id FROM kubernetes_clusters WHERE organization_id = $2 AND deleted_at IS NULL)`;
    let sql = `SELECT ${NODE_COLUMNS} FROM kubernetes_nodes WHERE cluster_id = $1 AND ${orgSubquery}`;
    let countSql = `SELECT COUNT(*) as total FROM kubernetes_nodes WHERE cluster_id = $1 AND ${orgSubquery}`;
    const params: unknown[] = [filter.clusterId, tenantContext.organizationId];
    let paramIdx = 3;

    if (filter?.name) {
      sql += ` AND name ILIKE $${paramIdx}`;
      countSql += ` AND name ILIKE $${paramIdx}`;
      params.push(`%${filter.name}%`);
      paramIdx++;
    }
    if (filter?.status) {
      sql += ` AND status = $${paramIdx}`;
      countSql += ` AND status = $${paramIdx}`;
      params.push(filter.status);
      paramIdx++;
    }

    sql += ` ORDER BY updated_at DESC NULLS LAST LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`;
    countSql += ``;

    const countResult = await this.dataSource.query(countSql, params);
    const total = parseInt(countResult[0]?.total || "0", 10);

    const rows = await this.dataSource.query(sql, [...params, limit, offset]);
    const totalPages = Math.ceil(total / limit);

    return {
      data: rows,
      total,
      page,
      limit,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    };
  }
}

/**
 * Query K8s Pods Handler
 * Lists Kubernetes pods filtered by cluster, optional namespace, and tenant context
 */
@QueryHandler(QueryK8sPodsQuery)
export class QueryK8sPodsHandler implements IQueryHandler<QueryK8sPodsQuery> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async execute(query: QueryK8sPodsQuery) {
    const { tenantContext, filter, pagination } = query;
    const page = pagination?.page || 1;
    const limit = pagination?.limit || DEFAULT_QUERY_LIMIT;
    const offset = (page - 1) * limit;

    // kubernetes_pods has no organization_id column; scope via cluster ownership
    const orgSubquery = `p.cluster_id IN (SELECT id FROM kubernetes_clusters WHERE organization_id = $2 AND deleted_at IS NULL)`;
    let sql = `SELECT ${POD_SELECT} FROM kubernetes_pods p LEFT JOIN kubernetes_namespaces ns ON p.namespace_id = ns.id LEFT JOIN kubernetes_nodes kn ON p.node_id = kn.id WHERE p.cluster_id = $1 AND ${orgSubquery}`;
    let countSql = `SELECT COUNT(*) as total FROM kubernetes_pods p WHERE p.cluster_id = $1 AND p.cluster_id IN (SELECT id FROM kubernetes_clusters WHERE organization_id = $2 AND deleted_at IS NULL)`;
    const params: unknown[] = [filter.clusterId, tenantContext.organizationId];
    let paramIdx = 3;

    if (filter?.namespaceId) {
      sql += ` AND p.namespace_id = $${paramIdx}`;
      countSql += ` AND p.namespace_id = $${paramIdx}`;
      params.push(filter.namespaceId);
      paramIdx++;
    }
    // Support filtering by namespace name (used by the cluster controller)
    if ((filter as any)?.namespace) {
      sql += ` AND ns.name = $${paramIdx}`;
      countSql += ` AND p.namespace_id IN (SELECT id FROM kubernetes_namespaces WHERE cluster_id = $1 AND name = $${paramIdx})`;
      params.push((filter as any).namespace);
      paramIdx++;
    }
    if (filter?.name) {
      sql += ` AND p.name ILIKE $${paramIdx}`;
      countSql += ` AND p.name ILIKE $${paramIdx}`;
      params.push(`%${filter.name}%`);
      paramIdx++;
    }
    if (filter?.phase) {
      sql += ` AND p.phase = $${paramIdx}`;
      countSql += ` AND p.phase = $${paramIdx}`;
      params.push(filter.phase);
      paramIdx++;
    }
    if (filter?.nodeName) {
      sql += ` AND kn.name = $${paramIdx}`;
      countSql += ` AND p.node_id IN (SELECT id FROM kubernetes_nodes WHERE cluster_id = $1 AND name = $${paramIdx})`;
      params.push(filter.nodeName);
      paramIdx++;
    }

    sql += ` ORDER BY p.updated_at DESC NULLS LAST LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`;
    countSql += ``;

    const countResult = await this.dataSource.query(countSql, params);
    const total = parseInt(countResult[0]?.total || "0", 10);

    const rows = await this.dataSource.query(sql, [...params, limit, offset]);
    const totalPages = Math.ceil(total / limit);

    return {
      data: rows,
      total,
      page,
      limit,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    };
  }
}

/**
 * Query K8s Deployments Handler
 * Lists Kubernetes deployments filtered by cluster and tenant context
 */
@QueryHandler(QueryK8sDeploymentsQuery)
export class QueryK8sDeploymentsHandler implements IQueryHandler<QueryK8sDeploymentsQuery> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async execute(query: QueryK8sDeploymentsQuery) {
    const { tenantContext, filter, pagination } = query;
    const page = pagination?.page || 1;
    const limit = pagination?.limit || DEFAULT_QUERY_LIMIT;
    const offset = (page - 1) * limit;

    let sql = `SELECT ${DEPLOYMENT_COLUMNS} FROM kubernetes_deployments WHERE organization_id = $1 AND cluster_id = $2`; // no deleted_at column in this table
    let countSql = `SELECT COUNT(*) as total FROM kubernetes_deployments WHERE organization_id = $1 AND cluster_id = $2`;
    const params: unknown[] = [tenantContext.organizationId, filter.clusterId];
    let paramIdx = 3;

    if (filter?.namespaceId) {
      sql += ` AND namespace_id = $${paramIdx}`;
      countSql += ` AND namespace_id = $${paramIdx}`;
      params.push(filter.namespaceId);
      paramIdx++;
    }
    if (filter?.name) {
      sql += ` AND name ILIKE $${paramIdx}`;
      countSql += ` AND name ILIKE $${paramIdx}`;
      params.push(`%${filter.name}%`);
      paramIdx++;
    }

    sql += ` ORDER BY updated_at DESC NULLS LAST LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`;

    const countResult = await this.dataSource.query(countSql, params);
    const total = parseInt(countResult[0]?.total || "0", 10);

    const rows = await this.dataSource.query(sql, [...params, limit, offset]);
    const totalPages = Math.ceil(total / limit);

    return {
      data: rows,
      total,
      page,
      limit,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    };
  }
}

/**
 * Query K8s Persistent Volumes Handler
 * Lists Kubernetes persistent volumes filtered by cluster and tenant context
 */
@QueryHandler(QueryK8sPVsQuery)
export class QueryK8sPVsHandler implements IQueryHandler<QueryK8sPVsQuery> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async execute(query: QueryK8sPVsQuery) {
    const { tenantContext, filter, pagination } = query;
    const page = pagination?.page || 1;
    const limit = pagination?.limit || DEFAULT_QUERY_LIMIT;
    const offset = (page - 1) * limit;

    let sql = `SELECT ${PV_COLUMNS} FROM kubernetes_persistent_volumes WHERE organization_id = $1 AND cluster_id = $2`;
    let countSql = `SELECT COUNT(*) as total FROM kubernetes_persistent_volumes WHERE organization_id = $1 AND cluster_id = $2`;
    const params: unknown[] = [tenantContext.organizationId, filter.clusterId];
    let paramIdx = 3;

    if (filter?.name) {
      sql += ` AND name ILIKE $${paramIdx}`;
      countSql += ` AND name ILIKE $${paramIdx}`;
      params.push(`%${filter.name}%`);
      paramIdx++;
    }
    if (filter?.status) {
      sql += ` AND status = $${paramIdx}`;
      countSql += ` AND status = $${paramIdx}`;
      params.push(filter.status);
      paramIdx++;
    }
    if (filter?.storageClass) {
      sql += ` AND storage_class = $${paramIdx}`;
      countSql += ` AND storage_class = $${paramIdx}`;
      params.push(filter.storageClass);
      paramIdx++;
    }

    sql += ` ORDER BY updated_at DESC NULLS LAST LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`;

    const countResult = await this.dataSource.query(countSql, params);
    const total = parseInt(countResult[0]?.total || "0", 10);

    const rows = await this.dataSource.query(sql, [...params, limit, offset]);
    const totalPages = Math.ceil(total / limit);

    return {
      data: rows,
      total,
      page,
      limit,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    };
  }
}

/**
 * Query K8s Persistent Volume Claims Handler
 * Lists Kubernetes PVCs filtered by cluster and tenant context
 */
@QueryHandler(QueryK8sPVCsQuery)
export class QueryK8sPVCsHandler implements IQueryHandler<QueryK8sPVCsQuery> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async execute(query: QueryK8sPVCsQuery) {
    const { tenantContext, filter, pagination } = query;
    const page = pagination?.page || 1;
    const limit = pagination?.limit || DEFAULT_QUERY_LIMIT;
    const offset = (page - 1) * limit;

    let sql = `SELECT ${PVC_COLUMNS} FROM kubernetes_persistent_volume_claims WHERE organization_id = $1 AND cluster_id = $2`;
    let countSql = `SELECT COUNT(*) as total FROM kubernetes_persistent_volume_claims WHERE organization_id = $1 AND cluster_id = $2`;
    const params: unknown[] = [tenantContext.organizationId, filter.clusterId];
    let paramIdx = 3;

    if (filter?.namespaceId) {
      sql += ` AND namespace_id = $${paramIdx}`;
      countSql += ` AND namespace_id = $${paramIdx}`;
      params.push(filter.namespaceId);
      paramIdx++;
    }
    if (filter?.name) {
      sql += ` AND name ILIKE $${paramIdx}`;
      countSql += ` AND name ILIKE $${paramIdx}`;
      params.push(`%${filter.name}%`);
      paramIdx++;
    }
    if (filter?.status) {
      sql += ` AND status = $${paramIdx}`;
      countSql += ` AND status = $${paramIdx}`;
      params.push(filter.status);
      paramIdx++;
    }
    if (filter?.storageClass) {
      sql += ` AND storage_class = $${paramIdx}`;
      countSql += ` AND storage_class = $${paramIdx}`;
      params.push(filter.storageClass);
      paramIdx++;
    }

    sql += ` ORDER BY updated_at DESC NULLS LAST LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`;

    const countResult = await this.dataSource.query(countSql, params);
    const total = parseInt(countResult[0]?.total || "0", 10);

    const rows = await this.dataSource.query(sql, [...params, limit, offset]);
    const totalPages = Math.ceil(total / limit);

    return {
      data: rows,
      total,
      page,
      limit,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    };
  }
}

/**
 * Get K8s Resource Counts Handler
 * Returns aggregate counts of all K8s resource types for the tenant,
 * optionally scoped to a specific cluster
 */
@QueryHandler(GetK8sResourceCountsQuery)
export class GetK8sResourceCountsHandler implements IQueryHandler<GetK8sResourceCountsQuery> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async execute(query: GetK8sResourceCountsQuery): Promise<K8sResourceCounts> {
    const { tenantContext, clusterId } = query;
    const orgId = tenantContext.organizationId;

    // Tables WITH organization_id + deleted_at: clusters, deployments, services, pvs, pvcs
    const orgCondition = clusterId
      ? `organization_id = $1 AND cluster_id = $2 AND deleted_at IS NULL`
      : `organization_id = $1 AND deleted_at IS NULL`;
    const orgParams = clusterId ? [orgId, clusterId] : [orgId];

    // For clusters table, cluster_id filter applies to the id column (it IS the cluster)
    const clusterCondition = clusterId
      ? `organization_id = $1 AND id = $2 AND deleted_at IS NULL`
      : `organization_id = $1 AND deleted_at IS NULL`;

    // Tables WITHOUT organization_id or deleted_at: nodes, namespaces, pods
    // Must be scoped via cluster ownership subquery
    const clusterSubquery = clusterId
      ? `SELECT id FROM kubernetes_clusters WHERE organization_id = $1 AND id = $2 AND deleted_at IS NULL`
      : `SELECT id FROM kubernetes_clusters WHERE organization_id = $1 AND deleted_at IS NULL`;
    const noOrgCondition = `cluster_id IN (${clusterSubquery})`;

    const [clusters, nodes, namespaces, pods, deployments, services, pvs] =
      await Promise.all([
        this.dataSource.query(
          `SELECT COUNT(*) as count FROM kubernetes_clusters WHERE ${clusterCondition}`,
          orgParams,
        ),
        this.dataSource.query(
          `SELECT COUNT(*) as count FROM kubernetes_nodes WHERE ${noOrgCondition}`,
          orgParams,
        ),
        this.dataSource.query(
          `SELECT COUNT(*) as count FROM kubernetes_namespaces WHERE ${noOrgCondition}`,
          orgParams,
        ),
        this.dataSource.query(
          `SELECT COUNT(*) as count FROM kubernetes_pods WHERE ${noOrgCondition}`,
          orgParams,
        ),
        this.dataSource.query(
          `SELECT COUNT(*) as count FROM kubernetes_deployments WHERE ${orgCondition}`,
          orgParams,
        ),
        this.dataSource.query(
          `SELECT COUNT(*) as count FROM kubernetes_services WHERE ${orgCondition}`,
          orgParams,
        ),
        this.dataSource.query(
          `SELECT COUNT(*) as count FROM kubernetes_persistent_volumes WHERE ${orgCondition}`,
          orgParams,
        ),
      ]);

    return {
      clusters: parseInt(clusters[0]?.count || "0", 10),
      nodes: parseInt(nodes[0]?.count || "0", 10),
      namespaces: parseInt(namespaces[0]?.count || "0", 10),
      pods: parseInt(pods[0]?.count || "0", 10),
      deployments: parseInt(deployments[0]?.count || "0", 10),
      services: parseInt(services[0]?.count || "0", 10),
      pvs: parseInt(pvs[0]?.count || "0", 10),
    };
  }
}
