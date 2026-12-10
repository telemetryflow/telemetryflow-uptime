import type { ReportSectionConfig } from '../../domain/aggregates';
import type { ScheduleConfig } from '../../domain/value-objects';

export class UpdateReportDefinitionCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
    public readonly name?: string,
    public readonly description?: string,
    public readonly type?: string,
    public readonly sections?: ReportSectionConfig[],
    public readonly schedule?: string,
    public readonly scheduleConfig?: ScheduleConfig,
    public readonly format?: string,
    public readonly recipients?: string[],
    public readonly notificationChannelIds?: string[],
    public readonly filters?: Record<string, unknown>,
    public readonly enabled?: boolean,
  ) {}
}
