import { WidgetConfigProps } from '../../domain';

export class AddWidgetCommand {
  constructor(
    public readonly dashboardId: string,
    public readonly organizationId: string,
    public readonly widget: WidgetConfigProps,
    public readonly updatedBy: string,
  ) {}
}

export class UpdateWidgetCommand {
  constructor(
    public readonly dashboardId: string,
    public readonly widgetId: string,
    public readonly organizationId: string,
    public readonly updates: Partial<WidgetConfigProps>,
    public readonly updatedBy: string,
  ) {}
}

export class RemoveWidgetCommand {
  constructor(
    public readonly dashboardId: string,
    public readonly widgetId: string,
    public readonly organizationId: string,
    public readonly updatedBy: string,
  ) {}
}
