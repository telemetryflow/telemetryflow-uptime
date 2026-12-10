import { Inject, NotFoundException } from "@nestjs/common";
import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { DASHBOARD_REPOSITORY, IDashboardRepository } from "../../domain";
import { ShareDashboardCommand } from "../commands";

export interface ShareDashboardResult {
  id: string;
  isPublic: boolean;
  publicToken?: string;
}

@CommandHandler(ShareDashboardCommand)
export class ShareDashboardHandler implements ICommandHandler<ShareDashboardCommand> {
  constructor(
    @Inject(DASHBOARD_REPOSITORY)
    private readonly dashboardRepository: IDashboardRepository,
  ) {}

  async execute(command: ShareDashboardCommand): Promise<ShareDashboardResult> {
    const dashboard = await this.dashboardRepository.findById(command.id);

    if (!dashboard) {
      throw new NotFoundException(`Dashboard not found: ${command.id}`);
    }

    // Verify organization ownership
    if (dashboard.getOrganizationId() !== command.organizationId) {
      throw new NotFoundException(`Dashboard not found: ${command.id}`);
    }

    let publicToken: string | undefined;

    if (command.makePublic) {
      publicToken = dashboard.makePublic();
    } else {
      dashboard.makePrivate();
    }

    // Save changes
    await this.dashboardRepository.save(dashboard);

    return {
      id: dashboard.getId(),
      isPublic: dashboard.isPublic(),
      publicToken: dashboard.getPublicToken(),
    };
  }
}
