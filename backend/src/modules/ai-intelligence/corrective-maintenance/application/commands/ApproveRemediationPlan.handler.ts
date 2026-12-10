import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { ApproveRemediationPlanCommand } from "./ApproveRemediationPlan.command";
import { REMEDIATION_PLAN_REPOSITORY } from "../../domain/repositories/IRemediationPlanRepository";
import type { IRemediationPlanRepository } from "../../domain/repositories/IRemediationPlanRepository";
import { PlanNotificationService } from "../../infrastructure/services/PlanNotification.service";

@CommandHandler(ApproveRemediationPlanCommand)
export class ApproveRemediationPlanHandler
  implements ICommandHandler<ApproveRemediationPlanCommand>
{
  constructor(
    @Inject(REMEDIATION_PLAN_REPOSITORY)
    private readonly planRepo: IRemediationPlanRepository,
    private readonly planNotification: PlanNotificationService,
  ) {}

  async execute(command: ApproveRemediationPlanCommand) {
    const plan = await this.planRepo.findById(command.planId, command.organizationId);
    if (!plan) throw new NotFoundException(`Remediation plan ${command.planId} not found`);
    plan.approve(command.userId);
    const updated = await this.planRepo.update(plan);
    await this.planNotification.notifyApproved(updated);
    return updated;
  }
}
