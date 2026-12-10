import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { RejectRemediationPlanCommand } from "./RejectRemediationPlan.command";
import { REMEDIATION_PLAN_REPOSITORY } from "../../domain/repositories/IRemediationPlanRepository";
import type { IRemediationPlanRepository } from "../../domain/repositories/IRemediationPlanRepository";
import { PlanNotificationService } from "../../infrastructure/services/PlanNotification.service";

@CommandHandler(RejectRemediationPlanCommand)
export class RejectRemediationPlanHandler
  implements ICommandHandler<RejectRemediationPlanCommand>
{
  constructor(
    @Inject(REMEDIATION_PLAN_REPOSITORY)
    private readonly planRepo: IRemediationPlanRepository,
    private readonly planNotification: PlanNotificationService,
  ) {}

  async execute(command: RejectRemediationPlanCommand) {
    const plan = await this.planRepo.findById(command.planId, command.organizationId);
    if (!plan) throw new NotFoundException(`Remediation plan ${command.planId} not found`);
    plan.reject(command.userId, command.comment);
    const updated = await this.planRepo.update(plan);
    await this.planNotification.notifyRejected(updated, command.comment);
    return updated;
  }
}
