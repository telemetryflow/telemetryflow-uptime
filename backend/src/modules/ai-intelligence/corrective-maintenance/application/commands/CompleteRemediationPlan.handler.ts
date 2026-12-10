import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { CompleteRemediationPlanCommand } from "./CompleteRemediationPlan.command";
import { REMEDIATION_PLAN_REPOSITORY } from "../../domain/repositories/IRemediationPlanRepository";
import type { IRemediationPlanRepository } from "../../domain/repositories/IRemediationPlanRepository";
import { PlanNotificationService } from "../../infrastructure/services/PlanNotification.service";

@CommandHandler(CompleteRemediationPlanCommand)
export class CompleteRemediationPlanHandler
  implements ICommandHandler<CompleteRemediationPlanCommand>
{
  constructor(
    @Inject(REMEDIATION_PLAN_REPOSITORY)
    private readonly planRepo: IRemediationPlanRepository,
    private readonly planNotification: PlanNotificationService,
  ) {}

  async execute(command: CompleteRemediationPlanCommand) {
    const plan = await this.planRepo.findById(command.planId, command.organizationId);
    if (!plan) throw new NotFoundException(`Remediation plan ${command.planId} not found`);
    const actionCount = plan.actions.length;
    plan.complete();
    const updated = await this.planRepo.update(plan);
    await this.planNotification.notifyCompleted(updated, actionCount);
    return updated;
  }
}
