import { Inject, NotFoundException } from "@nestjs/common";
import { CommandHandler, ICommandHandler, EventBus } from "@nestjs/cqrs";
import { DASHBOARD_REPOSITORY, IDashboardRepository } from "../../domain";
import { UpdateDashboardCommand } from "../commands";

export interface UpdateDashboardResult {
  id: string;
  name: string;
  version: number;
  updatedAt: Date;
}

@CommandHandler(UpdateDashboardCommand)
export class UpdateDashboardHandler implements ICommandHandler<UpdateDashboardCommand> {
  constructor(
    @Inject(DASHBOARD_REPOSITORY)
    private readonly dashboardRepository: IDashboardRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(
    command: UpdateDashboardCommand,
  ): Promise<UpdateDashboardResult> {
    const dashboard = await this.dashboardRepository.findById(command.id);

    if (!dashboard) {
      throw new NotFoundException(`Dashboard not found: ${command.id}`);
    }

    // Verify organization ownership
    if (dashboard.getOrganizationId() !== command.organizationId) {
      throw new NotFoundException(`Dashboard not found: ${command.id}`);
    }

    // Check for duplicate name if name is being changed
    if (command.name && command.name !== dashboard.getName()) {
      const exists = await this.dashboardRepository.existsByName(
        command.organizationId,
        command.name,
        command.id,
      );

      if (exists) {
        throw new Error(`Dashboard with name "${command.name}" already exists`);
      }
    }

    // Update the dashboard
    dashboard.update(
      {
        name: command.name,
        description: command.description,
        layout: command.layout,
        widgets: command.widgets,
        variables: command.variables,
        timeRange: command.timeRange,
        refreshInterval: command.refreshInterval,
        tags: command.tags,
      },
      command.updatedBy,
    );

    // Save changes
    await this.dashboardRepository.save(dashboard);

    // Publish domain events
    for (const event of dashboard.domainEvents) {
      this.eventBus.publish(event);
    }
    dashboard.clearEvents();

    return {
      id: dashboard.getId(),
      name: dashboard.getName(),
      version: dashboard.getVersion(),
      updatedAt: dashboard.getUpdatedAt(),
    };
  }
}
