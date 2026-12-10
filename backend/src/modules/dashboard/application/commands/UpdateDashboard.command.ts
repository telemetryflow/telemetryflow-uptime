import {
  DashboardLayout,
  WidgetConfigProps,
  DashboardVariableProps,
  TimeRange,
} from '../../domain';

export class UpdateDashboardCommand {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
    public readonly updatedBy: string,
    public readonly name?: string,
    public readonly description?: string,
    public readonly layout?: DashboardLayout,
    public readonly widgets?: WidgetConfigProps[],
    public readonly variables?: DashboardVariableProps[],
    public readonly timeRange?: TimeRange,
    public readonly refreshInterval?: number,
    public readonly tags?: string[],
  ) {}
}
