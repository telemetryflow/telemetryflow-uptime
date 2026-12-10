import type { ReportSectionConfig } from '../../domain/aggregates';
import type { ScheduleConfig } from '../../domain/value-objects';

export class CreateReportDefinitionCommand {
  constructor(
    public readonly organizationId: string,
    public readonly createdBy: string,
    public readonly name: string,
    public readonly type: string,
    public readonly schedule: string,
    public readonly sections: ReportSectionConfig[],
    public readonly scheduleConfig: ScheduleConfig,
    public readonly description?: string,
    public readonly workspaceId?: string,
    public readonly format?: string,
    public readonly recipients?: string[],
    public readonly notificationChannelIds?: string[],
    public readonly filters?: Record<string, unknown>,
  ) {}
}
