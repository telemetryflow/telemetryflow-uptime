import type { ReportSectionConfig } from '../../domain/aggregates';
import type { ScheduleConfig } from '../../domain/value-objects';
import { ReportDefinition } from '../../domain/aggregates';

export class ReportDefinitionResponseDto {
  id: string;
  organizationId: string;
  workspaceId: string | null;
  name: string;
  description: string | null;
  type: string;
  sections: ReportSectionConfig[];
  schedule: string;
  scheduleConfig: ScheduleConfig;
  format: string;
  recipients: string[];
  notificationChannelIds: string[];
  filters: Record<string, unknown>;
  enabled: boolean;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;

  static fromDomain(definition: ReportDefinition): ReportDefinitionResponseDto {
    const dto = new ReportDefinitionResponseDto();
    dto.id = definition.getId();
    dto.organizationId = definition.getOrganizationId();
    dto.workspaceId = definition.getWorkspaceId() ?? null;
    dto.name = definition.getName();
    dto.description = definition.getDescription() ?? null;
    dto.type = definition.getType();
    dto.sections = definition.getSections();
    dto.schedule = definition.getSchedule();
    dto.scheduleConfig = definition.getScheduleConfig() ?? { hour: 0, timezone: 'UTC' };
    dto.format = definition.getFormat();
    dto.recipients = definition.getRecipients();
    dto.notificationChannelIds = definition.getNotificationChannelIds();
    dto.filters = definition.getFilters();
    dto.enabled = definition.isEnabled();
    dto.createdBy = definition.getCreatedBy();
    dto.createdAt = definition.getCreatedAt();
    dto.updatedAt = definition.getUpdatedAt();
    return dto;
  }
}
