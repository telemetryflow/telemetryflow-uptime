import { Inject, NotFoundException } from "@nestjs/common";
import { CommandHandler, ICommandHandler, EventBus } from "@nestjs/cqrs";
import {
  DASHBOARD_REPOSITORY,
  IDashboardRepository,
  DashboardDeletedEvent,
} from "../../domain";
import { DeleteDashboardCommand } from "../commands";

@CommandHandler(DeleteDashboardCommand)
export class DeleteDashboardHandler implements ICommandHandler<DeleteDashboardCommand> {
  constructor(
    @Inject(DASHBOARD_REPOSITORY)
    private readonly dashboardRepository: IDashboardRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: DeleteDashboardCommand): Promise<void> {
    const dashboard = await this.dashboardRepository.findById(command.id);

    if (!dashboard) {
      throw new NotFoundException(`Dashboard not found: ${command.id}`);
    }

    // Verify organization ownership
    if (dashboard.getOrganizationId() !== command.organizationId) {
      throw new NotFoundException(`Dashboard not found: ${command.id}`);
    }

    // Delete from repository
    await this.dashboardRepository.delete(command.id);

    // Publish domain event
    this.eventBus.publish(
      new DashboardDeletedEvent(
        command.id,
        command.organizationId,
        command.deletedBy,
        new Date(),
      ),
    );
  }
}
