import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import { NotFoundException } from "@nestjs/common";
import {
  QueryAgentsQuery,
  GetAgentByIdQuery,
  GetAgentTypesQuery,
  GetAgentStatusesQuery,
} from "../../queries/infrastructure/QueryAgents.query";
import { DEFAULT_QUERY_LIMIT } from "@/shared/dto/pagination.dto";

const AGENT_COLUMNS = "id, name, type, host, port, status, version, labels, config, last_heartbeat, organization_id, workspace_id, tenant_id, created_at, updated_at, deleted_at";

/**
 * Query Agents Handler
 * Lists agents with filtering and pagination scoped to tenant context
 */
@QueryHandler(QueryAgentsQuery)
export class QueryAgentsHandler implements IQueryHandler<QueryAgentsQuery> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async execute(query: QueryAgentsQuery) {
    const { tenantContext, filter, pagination } = query;
    const page = pagination?.page || 1;
    const limit = pagination?.limit || DEFAULT_QUERY_LIMIT;
    const offset = (page - 1) * limit;

    let sql = `SELECT ${AGENT_COLUMNS} FROM agents WHERE organization_id = $1`;
    let countSql = `SELECT COUNT(*) as total FROM agents WHERE organization_id = $1`;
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
    if (filter?.type) {
      sql += ` AND type = $${paramIdx}`;
      countSql += ` AND type = $${paramIdx}`;
      params.push(filter.type);
      paramIdx++;
    }
    if (filter?.status) {
      sql += ` AND status = $${paramIdx}`;
      countSql += ` AND status = $${paramIdx}`;
      params.push(filter.status);
      paramIdx++;
    }
    if (filter?.host) {
      sql += ` AND hostname ILIKE $${paramIdx}`;
      countSql += ` AND hostname ILIKE $${paramIdx}`;
      params.push(`%${filter.host}%`);
      paramIdx++;
    }

    sql += ` AND deleted_at IS NULL ORDER BY last_heartbeat_at DESC NULLS LAST LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`;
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
 * Get Agent By ID Handler
 * Retrieves a single agent by ID scoped to tenant context
 */
@QueryHandler(GetAgentByIdQuery)
export class GetAgentByIdHandler implements IQueryHandler<GetAgentByIdQuery> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async execute(query: GetAgentByIdQuery) {
    const { tenantContext, agentId } = query;
    const rows = await this.dataSource.query(
      `SELECT ${AGENT_COLUMNS} FROM agents WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
      [agentId, tenantContext.organizationId],
    );
    if (rows.length === 0) {
      throw new NotFoundException(`Agent ${agentId} not found`);
    }
    return rows[0];
  }
}

/**
 * Get Agent Types Handler
 * Returns distinct agent types for the tenant
 */
@QueryHandler(GetAgentTypesQuery)
export class GetAgentTypesHandler implements IQueryHandler<GetAgentTypesQuery> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async execute(query: GetAgentTypesQuery) {
    const rows = await this.dataSource.query(
      `SELECT DISTINCT type FROM agents WHERE organization_id = $1 AND deleted_at IS NULL ORDER BY type`,
      [query.tenantContext.organizationId],
    );
    return rows.map((r: any) => r.type);
  }
}

/**
 * Get Agent Statuses Handler
 * Returns agent count grouped by status for the tenant
 */
@QueryHandler(GetAgentStatusesQuery)
export class GetAgentStatusesHandler implements IQueryHandler<GetAgentStatusesQuery> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async execute(query: GetAgentStatusesQuery) {
    const rows = await this.dataSource.query(
      `SELECT status, COUNT(*) as count FROM agents WHERE organization_id = $1 AND deleted_at IS NULL GROUP BY status ORDER BY status`,
      [query.tenantContext.organizationId],
    );
    return rows.reduce((acc: Record<string, number>, r: any) => {
      acc[r.status] = parseInt(r.count, 10);
      return acc;
    }, {});
  }
}
