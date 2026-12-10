import { ReportExecutionEntity } from '../../infrastructure/entities';

export class ReportExecutionResponseDto {
  id: string;
  reportDefinitionId: string;
  organizationId: string;
  status: string;
  periodStart: Date;
  periodEnd: Date;
  result: Record<string, unknown> | null;
  summary: Record<string, unknown> | null;
  error: string | null;
  executionTimeMs: number | null;
  triggeredBy: string;
  triggeredByUser: string | null;
  createdAt: Date;

  static fromEntity(entity: ReportExecutionEntity): ReportExecutionResponseDto {
    const dto = new ReportExecutionResponseDto();
    dto.id = entity.id;
    dto.reportDefinitionId = entity.reportDefinitionId;
    dto.organizationId = entity.organizationId;
    dto.status = entity.status;
    dto.periodStart = entity.periodStart;
    dto.periodEnd = entity.periodEnd;
    dto.result = entity.result;
    dto.summary = entity.summary;
    dto.error = entity.error;
    dto.executionTimeMs = entity.executionTimeMs;
    dto.triggeredBy = entity.triggeredBy;
    dto.triggeredByUser = entity.triggeredByUser;
    dto.createdAt = entity.createdAt;
    return dto;
  }
}
