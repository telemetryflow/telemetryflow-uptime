import { Inject, NotFoundException } from "@nestjs/common";
import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { DASHBOARD_REPOSITORY, IDashboardRepository } from "../../domain";
import { ToggleFavoriteDashboardCommand } from "../commands";

export interface ToggleFavoriteResult {
  id: string;
  isFavorite: boolean;
}

@CommandHandler(ToggleFavoriteDashboardCommand)
export class ToggleFavoriteDashboardHandler implements ICommandHandler<ToggleFavoriteDashboardCommand> {
  constructor(
    @Inject(DASHBOARD_REPOSITORY)
    private readonly dashboardRepository: IDashboardRepository,
  ) {}

  async execute(
    command: ToggleFavoriteDashboardCommand,
  ): Promise<ToggleFavoriteResult> {
    const dashboard = await this.dashboardRepository.findById(command.id);

    if (!dashboard) {
      throw new NotFoundException(`Dashboard not found: ${command.id}`);
    }

    // Verify organization ownership
    if (dashboard.getOrganizationId() !== command.organizationId) {
      throw new NotFoundException(`Dashboard not found: ${command.id}`);
    }

    // Toggle favorite status
    dashboard.toggleFavorite();

    // Save changes
    await this.dashboardRepository.save(dashboard);

    return {
      id: dashboard.getId(),
      isFavorite: dashboard.isFavorite(),
    };
  }
}
