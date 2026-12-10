import { Inject, NotFoundException } from "@nestjs/common";
import { CommandHandler, ICommandHandler, EventBus } from "@nestjs/cqrs";
import {
  Dashboard,
  DASHBOARD_REPOSITORY,
  IDashboardRepository,
} from "../../domain";
import { CloneDashboardCommand } from "../commands";

export interface CloneDashboardResult {
  id: string;
  name: string;
  organizationId: string;
  workspaceId?: string;
  createdAt: Date;
}

@CommandHandler(CloneDashboardCommand)
export class CloneDashboardHandler implements ICommandHandler<CloneDashboardCommand> {
  constructor(
    @Inject(DASHBOARD_REPOSITORY)
    private readonly dashboardRepository: IDashboardRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: CloneDashboardCommand): Promise<CloneDashboardResult> {
    const sourceDashboard = await this.dashboardRepository.findById(
      command.sourceDashboardId,
    );

    if (!sourceDashboard) {
      throw new NotFoundException(
        `Source dashboard not found: ${command.sourceDashboardId}`,
      );
    }

    // Verify source dashboard belongs to the organization or is public
    if (
      sourceDashboard.getOrganizationId() !== command.organizationId &&
      !sourceDashboard.isPublic()
    ) {
      throw new NotFoundException(
        `Source dashboard not found: ${command.sourceDashboardId}`,
      );
    }

    // Check if dashboard with same name already exists
    const exists = await this.dashboardRepository.existsByName(
      command.organizationId,
      command.newName,
    );

    if (exists) {
      throw new Error(
        `Dashboard with name "${command.newName}" already exists`,
      );
    }

    // Create the cloned dashboard
    const clonedDashboard = Dashboard.create({
      organizationId: command.organizationId,
      name: command.newName,
      createdBy: command.createdBy,
      description: sourceDashboard.getDescription(),
      workspaceId: command.workspaceId,
      layout: sourceDashboard.getLayout(),
      widgets: sourceDashboard.getWidgets(),
      variables: sourceDashboard.getVariables(),
      timeRange: sourceDashboard.getTimeRange(),
      refreshInterval: sourceDashboard.getRefreshInterval(),
      tags: sourceDashboard.getTags(),
      isPublic: false, // Cloned dashboards start as private
    });

    // Save to repository
    await this.dashboardRepository.save(clonedDashboard);

    // Publish domain events
    for (const event of clonedDashboard.domainEvents) {
      this.eventBus.publish(event);
    }
    clonedDashboard.clearEvents();

    return {
      id: clonedDashboard.getId(),
      name: clonedDashboard.getName(),
      organizationId: clonedDashboard.getOrganizationId(),
      workspaceId: clonedDashboard.getWorkspaceId(),
      createdAt: clonedDashboard.getCreatedAt(),
    };
  }
}
