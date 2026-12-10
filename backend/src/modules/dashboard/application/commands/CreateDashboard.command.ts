import {
  DashboardLayout,
  WidgetConfigProps,
  DashboardVariableProps,
  TimeRange,
} from '../../domain';

export class CreateDashboardCommand {
  constructor(
    public readonly organizationId: string,
    public readonly name: string,
    public readonly createdBy: string,
    public readonly description?: string,
    public readonly workspaceId?: string,
    public readonly layout?: DashboardLayout,
    public readonly widgets?: WidgetConfigProps[],
    public readonly variables?: DashboardVariableProps[],
    public readonly timeRange?: TimeRange,
    public readonly refreshInterval?: number,
    public readonly tags?: string[],
    public readonly isPublic?: boolean,
  ) {}
}
