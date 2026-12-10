import { Inject, Logger } from "@nestjs/common";
import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import {
  IAuditLogRepository,
  AuditLogFilters,
} from "../../domain/repositories/IAuditLogRepository";
import { ListAuditLogsQuery } from "../queries/ListAuditLogs.query";
import {
  AuditLogResponseDto,
  ListAuditLogsResponseDto,
} from "../dto/AuditLog.response.dto";
import { AuditLog } from "../../domain/aggregates/AuditLog";

@QueryHandler(ListAuditLogsQuery)
export class ListAuditLogsHandler
  implements IQueryHandler<ListAuditLogsQuery, ListAuditLogsResponseDto>
{
  private readonly logger = new Logger(ListAuditLogsHandler.name);

  constructor(
    @Inject("IAuditLogRepository")
    private readonly repository: IAuditLogRepository,
  ) {}

  async execute(query: ListAuditLogsQuery): Promise<ListAuditLogsResponseDto> {
    const { orgId, userId, action, resource, from, to, page, limit } = query;
    const offset = (page - 1) * limit;

    const filters: AuditLogFilters = {
      organizationId: orgId,
      userId,
      action,
      resource,
      fromTime: from,
      toTime: to,
    };

    this.logger.debug(
      `Listing audit logs for org=${orgId} page=${page} limit=${limit}`,
    );

    const [logs, total] = await Promise.all([
      this.repository.findAll(filters, { limit, offset }),
      this.repository.count(filters),
    ]);

    const totalPages = Math.ceil(total / limit);

    return {
      data: logs.map((log) => this.toDto(log)),
      total,
      page,
      limit,
      totalPages,
      hasNext: page < totalPages,
      hasPrevious: page > 1,
    };
  }

  private toDto(log: AuditLog): AuditLogResponseDto {
    return {
      id: log.id,
      organizationId: log.organizationId,
      userId: log.userId,
      action: log.action,
      resource: log.resource,
      resourceId: log.resourceId,
      metadata: log.metadata,
      ipAddress: log.ipAddress,
      timestamp: log.timestamp.toISOString(),
    };
  }
}
