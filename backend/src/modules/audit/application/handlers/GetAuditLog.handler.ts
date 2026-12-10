import { Inject, Logger, NotFoundException } from "@nestjs/common";
import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { IAuditLogRepository } from "../../domain/repositories/IAuditLogRepository";
import { GetAuditLogQuery } from "../queries/GetAuditLog.query";
import { AuditLogResponseDto } from "../dto/AuditLog.response.dto";
import { AuditLog } from "../../domain/aggregates/AuditLog";

@QueryHandler(GetAuditLogQuery)
export class GetAuditLogHandler
  implements IQueryHandler<GetAuditLogQuery, AuditLogResponseDto>
{
  private readonly logger = new Logger(GetAuditLogHandler.name);

  constructor(
    @Inject("IAuditLogRepository")
    private readonly repository: IAuditLogRepository,
  ) {}

  async execute(query: GetAuditLogQuery): Promise<AuditLogResponseDto> {
    const { id } = query;

    this.logger.debug(`Fetching audit log id=${id}`);

    const log = await this.repository.findById(id);

    if (!log) {
      throw new NotFoundException(`Audit log with id "${id}" not found`);
    }

    return this.toDto(log);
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
