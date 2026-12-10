import { Inject } from "@nestjs/common";
import { CommandHandler, ICommandHandler, EventBus } from "@nestjs/cqrs";
import {
  Dashboard,
  DASHBOARD_REPOSITORY,
  IDashboardRepository,
} from "../../domain";
import { CreateDashboardCommand } from "../commands";

export interface CreateDashboardResult {
  id: string;
  name: string;
  organizationId: string;
  workspaceId?: string;
  createdAt: Date;
}

@CommandHandler(CreateDashboardCommand)
export class CreateDashboardHandler implements ICommandHandler<CreateDashboardCommand> {
  constructor(
    @Inject(DASHBOARD_REPOSITORY)
    private readonly dashboardRepository: IDashboardRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(
    command: CreateDashboardCommand,
  ): Promise<CreateDashboardResult> {
    // Check if dashboard with same name already exists
    const exists = await this.dashboardRepository.existsByName(
      command.organizationId,
      command.name,
    );

    if (exists) {
      throw new Error(`Dashboard with name "${command.name}" already exists`);
    }

    // Create the dashboard aggregate
    const dashboard = Dashboard.create({
      organizationId: command.organizationId,
      name: command.name,
      createdBy: command.createdBy,
      description: command.description,
      workspaceId: command.workspaceId,
      layout: command.layout,
      widgets: command.widgets,
      variables: command.variables,
      timeRange: command.timeRange,
      refreshInterval: command.refreshInterval,
      tags: command.tags,
      isPublic: command.isPublic,
    });

    // Save to repository
    await this.dashboardRepository.save(dashboard);

    // Publish domain events
    for (const event of dashboard.domainEvents) {
      this.eventBus.publish(event);
    }
    dashboard.clearEvents();

    return {
      id: dashboard.getId(),
      name: dashboard.getName(),
      organizationId: dashboard.getOrganizationId(),
      workspaceId: dashboard.getWorkspaceId(),
      createdAt: dashboard.getCreatedAt(),
    };
  }
}
