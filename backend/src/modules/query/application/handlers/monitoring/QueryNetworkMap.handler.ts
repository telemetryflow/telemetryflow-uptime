import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Logger, NotFoundException } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import { DEFAULT_QUERY_LIMIT } from "@/shared/dto/pagination.dto";
import {
  QueryNetworkNodesQuery,
  GetNetworkNodeByIdQuery,
  QueryNetworkConnectionsQuery,
  GetNetworkMapQuery,
  GetNetworkTopologyQuery,
  GetNetworkFlowQuery,
} from "../../queries/monitoring";

// Explicit column lists (avoids SELECT alias.*)
const NODE_COLUMNS = [
  "n.id",
  "n.name",
  "n.type",
  "n.status",
  "n.ip_address",
  "n.hostname",
  "n.port",
  "n.namespace",
  "n.cluster",
  "n.region",
  "n.zone",
  "n.tags",
  "n.metadata",
  "n.organization_id",
  "n.workspace_id",
  "n.created_at",
  "n.updated_at",
  "n.deleted_at",
].join(", ");
const CONNECTION_COLUMNS = [
  "c.id",
  "c.source_node_id",
  "c.target_node_id",
  "c.type",
  "c.status",
  "c.source_port",
  "c.target_port",
  "c.protocol",
  "c.bandwidth",
  "c.latency",
  "c.packet_loss",
  "c.metadata",
  "c.organization_id",
  "c.created_at",
  "c.updated_at",
  "c.deleted_at",
].join(", ");

/**
 * Query Network Nodes Handler
 * Lists network nodes with filtering, pagination, and tenant context
 */
@QueryHandler(QueryNetworkNodesQuery)
export class QueryNetworkNodesHandler implements IQueryHandler<QueryNetworkNodesQuery> {
  private readonly logger = new Logger(QueryNetworkNodesHandler.name);

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async execute(query: QueryNetworkNodesQuery) {
    const { tenantContext, filter, pagination } = query;
    const page = pagination?.page || 1;
    const limit = pagination?.limit || DEFAULT_QUERY_LIMIT;
    const offset = pagination?.offset ?? (page - 1) * limit;

    const qb = this.dataSource
      .createQueryBuilder()
      .select(NODE_COLUMNS)
      .from("network_map_nodes", "n")
      .where("n.organization_id = :organizationId", {
        organizationId: tenantContext.organizationId,
      })
      .andWhere("n.deleted_at IS NULL");

    if (tenantContext.workspaceId) {
      qb.andWhere("n.workspace_id = :workspaceId", {
        workspaceId: tenantContext.workspaceId,
      });
    }

    // Apply filters
    if (filter?.name) {
      qb.andWhere("n.name ILIKE :name", { name: `%${filter.name}%` });
    }
    if (filter?.type) {
      qb.andWhere("n.type = :type", { type: filter.type });
    }
    if (filter?.status) {
      qb.andWhere("n.status = :status", { status: filter.status });
    }
    if (filter?.cluster) {
      qb.andWhere("n.cluster = :cluster", { cluster: filter.cluster });
    }
    if (filter?.namespace) {
      qb.andWhere("n.namespace = :namespace", {
        namespace: filter.namespace,
      });
    }
    if (filter?.region) {
      qb.andWhere("n.region = :region", { region: filter.region });
    }
    if (filter?.ipAddress) {
      qb.andWhere("n.ip_address = :ipAddress", {
        ipAddress: filter.ipAddress,
      });
    }

    // Get total count
    const countQb = qb.clone();
    const countResult = await countQb.select("COUNT(*)", "count").getRawOne();
    const total = parseInt(countResult?.count || "0", 10);

    // Apply pagination
    qb.orderBy("n.created_at", "DESC");
    qb.limit(limit);
    qb.offset(offset);

    const data = await qb.getRawMany();
    const totalPages = Math.ceil(total / limit);

    return {
      data,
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
 * Get Network Node By ID Handler
 */
@QueryHandler(GetNetworkNodeByIdQuery)
export class GetNetworkNodeByIdHandler implements IQueryHandler<GetNetworkNodeByIdQuery> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async execute(query: GetNetworkNodeByIdQuery) {
    const { tenantContext, nodeId } = query;

    const result = await this.dataSource
      .createQueryBuilder()
      .select(NODE_COLUMNS)
      .from("network_map_nodes", "n")
      .where("n.id = :nodeId", { nodeId })
      .andWhere("n.organization_id = :organizationId", {
        organizationId: tenantContext.organizationId,
      })
      .andWhere("n.deleted_at IS NULL")
      .getRawOne();

    if (!result) {
      throw new NotFoundException(`Network node with ID ${nodeId} not found`);
    }

    return result;
  }
}

/**
 * Query Network Connections Handler
 * Lists network connections with filtering and pagination
 */
@QueryHandler(QueryNetworkConnectionsQuery)
export class QueryNetworkConnectionsHandler implements IQueryHandler<QueryNetworkConnectionsQuery> {
  private readonly logger = new Logger(QueryNetworkConnectionsHandler.name);

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async execute(query: QueryNetworkConnectionsQuery) {
    const { tenantContext, filter, pagination } = query;
    const page = pagination?.page || 1;
    const limit = pagination?.limit || DEFAULT_QUERY_LIMIT;
    const offset = pagination?.offset ?? (page - 1) * limit;

    const qb = this.dataSource
      .createQueryBuilder()
      .select(CONNECTION_COLUMNS)
      .from("network_map_connections", "c")
      .where("c.organization_id = :organizationId", {
        organizationId: tenantContext.organizationId,
      })
      .andWhere("c.deleted_at IS NULL");

    if (tenantContext.workspaceId) {
      qb.andWhere("c.workspace_id = :workspaceId", {
        workspaceId: tenantContext.workspaceId,
      });
    }

    // Apply filters
    if (filter?.sourceNodeId) {
      qb.andWhere("c.source_node_id = :sourceNodeId", {
        sourceNodeId: filter.sourceNodeId,
      });
    }
    if (filter?.targetNodeId) {
      qb.andWhere("c.target_node_id = :targetNodeId", {
        targetNodeId: filter.targetNodeId,
      });
    }
    if (filter?.type) {
      qb.andWhere("c.type = :type", { type: filter.type });
    }
    if (filter?.protocol) {
      qb.andWhere("c.protocol = :protocol", { protocol: filter.protocol });
    }

    // Get total count
    const countQb = qb.clone();
    const countResult = await countQb.select("COUNT(*)", "count").getRawOne();
    const total = parseInt(countResult?.count || "0", 10);

    // Apply pagination
    qb.orderBy("c.created_at", "DESC");
    qb.limit(limit);
    qb.offset(offset);

    const data = await qb.getRawMany();
    const totalPages = Math.ceil(total / limit);

    return {
      data,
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
 * Get Network Map Handler
 * Returns the full network map: nodes and their connections
 */
@QueryHandler(GetNetworkMapQuery)
export class GetNetworkMapHandler implements IQueryHandler<GetNetworkMapQuery> {
  private readonly logger = new Logger(GetNetworkMapHandler.name);

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async execute(query: GetNetworkMapQuery) {
    const { tenantContext, cluster, namespace } = query;

    // Query nodes
    const nodesQb = this.dataSource
      .createQueryBuilder()
      .select(NODE_COLUMNS)
      .from("network_map_nodes", "n")
      .where("n.organization_id = :organizationId", {
        organizationId: tenantContext.organizationId,
      })
      .andWhere("n.deleted_at IS NULL");

    if (tenantContext.workspaceId) {
      nodesQb.andWhere("n.workspace_id = :workspaceId", {
        workspaceId: tenantContext.workspaceId,
      });
    }
    if (cluster) {
      nodesQb.andWhere("n.cluster = :cluster", { cluster });
    }
    if (namespace) {
      nodesQb.andWhere("n.namespace = :namespace", { namespace });
    }

    const nodes = await nodesQb.orderBy("n.name", "ASC").getRawMany();

    // Query connections for those nodes
    const connectionsQb = this.dataSource
      .createQueryBuilder()
      .select(CONNECTION_COLUMNS)
      .from("network_map_connections", "c")
      .where("c.organization_id = :organizationId", {
        organizationId: tenantContext.organizationId,
      })
      .andWhere("c.deleted_at IS NULL");

    if (tenantContext.workspaceId) {
      connectionsQb.andWhere("c.workspace_id = :workspaceId", {
        workspaceId: tenantContext.workspaceId,
      });
    }

    if (nodes.length > 0) {
      const nodeIds = nodes.map((n: any) => n.id);
      connectionsQb.andWhere(
        "(c.source_node_id IN (:...nodeIds) OR c.target_node_id IN (:...nodeIds))",
        { nodeIds },
      );
    }

    const connections = await connectionsQb
      .orderBy("c.created_at", "DESC")
      .getRawMany();

    return {
      nodes,
      connections,
      totalNodes: nodes.length,
      totalConnections: connections.length,
    };
  }
}

/**
 * Get Network Topology Handler
 * Returns the network topology as nodes and edges for graph visualization
 */
@QueryHandler(GetNetworkTopologyQuery)
export class GetNetworkTopologyHandler implements IQueryHandler<GetNetworkTopologyQuery> {
  private readonly logger = new Logger(GetNetworkTopologyHandler.name);

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async execute(query: GetNetworkTopologyQuery) {
    const { tenantContext, depth } = query;
    const maxDepth = depth || 10;

    // Get all nodes
    const networkNodes = await this.dataSource
      .createQueryBuilder()
      .select([
        "n.id AS id",
        "n.name AS name",
        "n.type AS type",
        "n.status AS status",
        "n.cluster AS cluster",
        "n.namespace AS namespace",
        "n.region AS region",
        "n.ip_address AS ip_address",
      ])
      .from("network_map_nodes", "n")
      .where("n.organization_id = :organizationId", {
        organizationId: tenantContext.organizationId,
      })
      .andWhere("n.deleted_at IS NULL")
      .orderBy("n.name", "ASC")
      .getRawMany();

    // Get all connections as edges
    const networkConnections = await this.dataSource
      .createQueryBuilder()
      .select([
        "c.id AS id",
        "c.source_node_id AS source",
        "c.target_node_id AS target",
        "c.type AS type",
        "c.protocol AS protocol",
      ])
      .from("network_map_connections", "c")
      .where("c.organization_id = :organizationId", {
        organizationId: tenantContext.organizationId,
      })
      .andWhere("c.deleted_at IS NULL")
      .getRawMany();

    // Build topology
    const nodes = networkNodes.map((n: any) => ({
      id: n.id,
      label: n.name,
      type: n.type,
      status: n.status,
      metadata: {
        cluster: n.cluster,
        namespace: n.namespace,
        region: n.region,
        ipAddress: n.ip_address,
      },
    }));

    const edges = networkConnections.map((c: any) => ({
      id: c.id,
      source: c.source,
      target: c.target,
      type: c.type,
      protocol: c.protocol,
    }));

    return {
      nodes,
      edges,
      depth: maxDepth,
      totalNodes: nodes.length,
      totalEdges: edges.length,
    };
  }
}

/**
 * Get Network Flow Handler
 * Returns network flow data for a given time range
 */
@QueryHandler(GetNetworkFlowQuery)
export class GetNetworkFlowHandler implements IQueryHandler<GetNetworkFlowQuery> {
  private readonly logger = new Logger(GetNetworkFlowHandler.name);

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async execute(query: GetNetworkFlowQuery) {
    const { tenantContext, from, to } = query;

    // Get connections with traffic data within time range
    const qb = this.dataSource
      .createQueryBuilder()
      .select([
        "c.id AS id",
        "c.source_node_id AS source_node_id",
        "c.target_node_id AS target_node_id",
        "c.type AS type",
        "c.protocol AS protocol",
        "sn.name AS source_name",
        "tn.name AS target_name",
      ])
      .from("network_map_connections", "c")
      .leftJoin("network_map_nodes", "sn", "sn.id = c.source_node_id")
      .leftJoin("network_map_nodes", "tn", "tn.id = c.target_node_id")
      .where("c.organization_id = :organizationId", {
        organizationId: tenantContext.organizationId,
      })
      .andWhere("c.deleted_at IS NULL");

    if (tenantContext.workspaceId) {
      qb.andWhere("c.workspace_id = :workspaceId", {
        workspaceId: tenantContext.workspaceId,
      });
    }

    if (from) {
      qb.andWhere("c.updated_at >= :from", { from });
    }
    if (to) {
      qb.andWhere("c.updated_at <= :to", { to });
    }

    qb.orderBy("c.updated_at", "DESC");

    const flows = await qb.getRawMany();

    return {
      flows,
      totalFlows: flows.length,
      timeRange: {
        from: from || null,
        to: to || null,
      },
    };
  }
}
