import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import { Inject, Logger, NotFoundException, Optional } from "@nestjs/common";
import {
  QueryVMsQuery,
  GetVMByIdQuery,
  GetVMProvidersQuery,
  GetVMStatusesQuery,
} from "../../queries/infrastructure/QueryVMs.query";
import { DEFAULT_QUERY_LIMIT } from "@/shared/dto/pagination.dto";
import {
  IAgentHealthRepository,
  AGENT_HEALTH_REPOSITORY,
} from "@/modules/monitoring/agent/infrastructure/persistence/IAgentHealthRepository";
import { extractMetricsFromHealth } from "@/modules/monitoring/agent/application/handlers/GetAgent.handler";

const VM_COLUMNS =
  "id, name, display_name, hostname, ip_addresses, provider, instance_type, region, zone, status, os_type, os_name, os_version, cpu_cores, memory_gb, disk_gb, agent_id, labels, tags, organization_id, workspace_id, tenant_id, last_seen, created_at, updated_at, deleted_at";

/**
 * Query VMs Handler
 * Lists virtual machines with filtering and pagination scoped to tenant context
 */
@QueryHandler(QueryVMsQuery)
export class QueryVMsHandler implements IQueryHandler<QueryVMsQuery> {
  private readonly logger = new Logger(QueryVMsHandler.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @Optional() @Inject(AGENT_HEALTH_REPOSITORY)
    private readonly healthRepository?: IAgentHealthRepository,
  ) {}

  async execute(query: QueryVMsQuery) {
    const { tenantContext, filter, pagination } = query;
    const page = pagination?.page || 1;
    const limit = pagination?.limit || DEFAULT_QUERY_LIMIT;
    const offset = (page - 1) * limit;

    let sql = `SELECT ${VM_COLUMNS} FROM virtual_machines WHERE organization_id = $1`;
    let countSql = `SELECT COUNT(*) as total FROM virtual_machines WHERE organization_id = $1`;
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
    if (filter?.hostname) {
      sql += ` AND hostname ILIKE $${paramIdx}`;
      countSql += ` AND hostname ILIKE $${paramIdx}`;
      params.push(`%${filter.hostname}%`);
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
    if (filter?.instanceType) {
      sql += ` AND instance_type = $${paramIdx}`;
      countSql += ` AND instance_type = $${paramIdx}`;
      params.push(filter.instanceType);
      paramIdx++;
    }

    sql += ` AND deleted_at IS NULL ORDER BY updated_at DESC NULLS LAST LIMIT $${paramIdx} OFFSET $${paramIdx + 1}`;
    countSql += ` AND deleted_at IS NULL`;

    const countResult = await this.dataSource.query(countSql, params);
    const total = parseInt(countResult[0]?.total || "0", 10);

    const rows = await this.dataSource.query(sql, [...params, limit, offset]);
    const totalPages = Math.ceil(total / limit);

    // Enrich VMs with latest metrics from agent health checks
    const enrichedData = await this.enrichWithMetrics(rows);

    return {
      data: enrichedData,
      total,
      page,
      limit,
      totalPages,
      hasNext: page < totalPages,
      hasPrev: page > 1,
    };
  }

  /**
   * For each VM linked to an agent, fetch the latest health check and
   * attach extracted metrics (cpu, memory, disk, network) to the response.
   */
  private async enrichWithMetrics(rows: any[]): Promise<any[]> {
    if (!this.healthRepository) return rows;

    const agentIds = rows
      .map((r) => r.agent_id)
      .filter((id): id is string => !!id);

    if (agentIds.length === 0) return rows;

    try {
      const healthMap = await this.healthRepository.findLatestByAgentIds(agentIds);

      return rows.map((row) => {
        if (!row.agent_id) return row;
        const health = healthMap.get(row.agent_id);
        if (!health) return row;

        const { latestMetrics, systemInfo, hostContext } = extractMetricsFromHealth(health);
        return { ...row, latestMetrics, systemInfo, hostContext };
      });
    } catch (error) {
      this.logger.warn(`Failed to enrich VMs with metrics: ${error.message}`);
      return rows;
    }
  }
}

/**
 * Get VM By ID Handler
 * Retrieves a single virtual machine by ID scoped to tenant context
 */
@QueryHandler(GetVMByIdQuery)
export class GetVMByIdHandler implements IQueryHandler<GetVMByIdQuery> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async execute(query: GetVMByIdQuery) {
    const { tenantContext, vmId } = query;
    const rows = await this.dataSource.query(
      `SELECT ${VM_COLUMNS} FROM virtual_machines WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
      [vmId, tenantContext.organizationId],
    );
    if (rows.length === 0) {
      throw new NotFoundException(`Virtual machine ${vmId} not found`);
    }
    return rows[0];
  }
}

/**
 * Get VM Providers Handler
 * Returns distinct VM providers for the tenant
 */
@QueryHandler(GetVMProvidersQuery)
export class GetVMProvidersHandler implements IQueryHandler<GetVMProvidersQuery> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async execute(query: GetVMProvidersQuery) {
    const rows = await this.dataSource.query(
      `SELECT DISTINCT provider FROM virtual_machines WHERE organization_id = $1 AND deleted_at IS NULL ORDER BY provider`,
      [query.tenantContext.organizationId],
    );
    return rows.map((r: any) => r.provider);
  }
}

/**
 * Get VM Statuses Handler
 * Returns VM count grouped by status for the tenant
 */
@QueryHandler(GetVMStatusesQuery)
export class GetVMStatusesHandler implements IQueryHandler<GetVMStatusesQuery> {
  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  async execute(query: GetVMStatusesQuery) {
    const rows = await this.dataSource.query(
      `SELECT status, COUNT(*) as count FROM virtual_machines WHERE organization_id = $1 AND deleted_at IS NULL GROUP BY status ORDER BY status`,
      [query.tenantContext.organizationId],
    );
    return rows.reduce((acc: Record<string, number>, r: any) => {
      acc[r.status] = parseInt(r.count, 10);
      return acc;
    }, {});
  }
}
