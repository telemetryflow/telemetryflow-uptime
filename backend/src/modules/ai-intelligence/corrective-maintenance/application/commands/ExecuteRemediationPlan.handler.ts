import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { ExecuteRemediationPlanCommand } from "./ExecuteRemediationPlan.command";
import { REMEDIATION_PLAN_REPOSITORY } from "../../domain/repositories/IRemediationPlanRepository";
import type { IRemediationPlanRepository } from "../../domain/repositories/IRemediationPlanRepository";

@CommandHandler(ExecuteRemediationPlanCommand)
export class ExecuteRemediationPlanHandler
  implements ICommandHandler<ExecuteRemediationPlanCommand>
{
  constructor(
    @Inject(REMEDIATION_PLAN_REPOSITORY)
    private readonly planRepo: IRemediationPlanRepository,
  ) {}

  async execute(command: ExecuteRemediationPlanCommand) {
    const plan = await this.planRepo.findById(command.planId, command.organizationId);
    if (!plan) throw new NotFoundException(`Remediation plan ${command.planId} not found`);
    plan.execute();
    return this.planRepo.update(plan);
  }
}
