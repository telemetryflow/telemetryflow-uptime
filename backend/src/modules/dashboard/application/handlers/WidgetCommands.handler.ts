import { Inject, NotFoundException } from "@nestjs/common";
import { CommandHandler, ICommandHandler, EventBus } from "@nestjs/cqrs";
import { DASHBOARD_REPOSITORY, IDashboardRepository } from "../../domain";
import {
  AddWidgetCommand,
  UpdateWidgetCommand,
  RemoveWidgetCommand,
} from "../commands";

export interface WidgetCommandResult {
  dashboardId: string;
  widgetId: string;
  version: number;
  updatedAt: Date;
}

@CommandHandler(AddWidgetCommand)
export class AddWidgetHandler implements ICommandHandler<AddWidgetCommand> {
  constructor(
    @Inject(DASHBOARD_REPOSITORY)
    private readonly dashboardRepository: IDashboardRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: AddWidgetCommand): Promise<WidgetCommandResult> {
    const dashboard = await this.dashboardRepository.findById(
      command.dashboardId,
    );

    if (!dashboard) {
      throw new NotFoundException(
        `Dashboard not found: ${command.dashboardId}`,
      );
    }

    // Verify organization ownership
    if (dashboard.getOrganizationId() !== command.organizationId) {
      throw new NotFoundException(
        `Dashboard not found: ${command.dashboardId}`,
      );
    }

    // Add the widget
    dashboard.addWidget(command.widget);

    // Save changes
    await this.dashboardRepository.save(dashboard);

    // Publish domain events
    for (const event of dashboard.domainEvents) {
      this.eventBus.publish(event);
    }
    dashboard.clearEvents();

    return {
      dashboardId: dashboard.getId(),
      widgetId: command.widget.id,
      version: dashboard.getVersion(),
      updatedAt: dashboard.getUpdatedAt(),
    };
  }
}

@CommandHandler(UpdateWidgetCommand)
export class UpdateWidgetHandler implements ICommandHandler<UpdateWidgetCommand> {
  constructor(
    @Inject(DASHBOARD_REPOSITORY)
    private readonly dashboardRepository: IDashboardRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: UpdateWidgetCommand): Promise<WidgetCommandResult> {
    const dashboard = await this.dashboardRepository.findById(
      command.dashboardId,
    );

    if (!dashboard) {
      throw new NotFoundException(
        `Dashboard not found: ${command.dashboardId}`,
      );
    }

    // Verify organization ownership
    if (dashboard.getOrganizationId() !== command.organizationId) {
      throw new NotFoundException(
        `Dashboard not found: ${command.dashboardId}`,
      );
    }

    // Update the widget
    dashboard.updateWidget(command.widgetId, command.updates);

    // Save changes
    await this.dashboardRepository.save(dashboard);

    // Publish domain events
    for (const event of dashboard.domainEvents) {
      this.eventBus.publish(event);
    }
    dashboard.clearEvents();

    return {
      dashboardId: dashboard.getId(),
      widgetId: command.widgetId,
      version: dashboard.getVersion(),
      updatedAt: dashboard.getUpdatedAt(),
    };
  }
}

@CommandHandler(RemoveWidgetCommand)
export class RemoveWidgetHandler implements ICommandHandler<RemoveWidgetCommand> {
  constructor(
    @Inject(DASHBOARD_REPOSITORY)
    private readonly dashboardRepository: IDashboardRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: RemoveWidgetCommand): Promise<WidgetCommandResult> {
    const dashboard = await this.dashboardRepository.findById(
      command.dashboardId,
    );

    if (!dashboard) {
      throw new NotFoundException(
        `Dashboard not found: ${command.dashboardId}`,
      );
    }

    // Verify organization ownership
    if (dashboard.getOrganizationId() !== command.organizationId) {
      throw new NotFoundException(
        `Dashboard not found: ${command.dashboardId}`,
      );
    }

    // Remove the widget
    dashboard.removeWidget(command.widgetId);

    // Save changes
    await this.dashboardRepository.save(dashboard);

    // Publish domain events
    for (const event of dashboard.domainEvents) {
      this.eventBus.publish(event);
    }
    dashboard.clearEvents();

    return {
      dashboardId: dashboard.getId(),
      widgetId: command.widgetId,
      version: dashboard.getVersion(),
      updatedAt: dashboard.getUpdatedAt(),
    };
  }
}
