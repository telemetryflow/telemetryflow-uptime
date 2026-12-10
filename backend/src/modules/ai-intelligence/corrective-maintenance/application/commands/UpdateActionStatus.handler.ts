import { REMEDIATION_PLAN_REPOSITORY } from "../../domain/repositories/IRemediationPlanRepository";
import type { IRemediationPlanRepository } from "../../domain/repositories/IRemediationPlanRepository";
import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { UpdateActionStatusCommand } from "./UpdateActionStatus.command";
import { REMEDIATION_ACTION_REPOSITORY } from "../../domain/repositories/IRemediationActionRepository";
import type { IRemediationActionRepository } from "../../domain/repositories/IRemediationActionRepository";
import { ActionStatus } from "../../domain/value-objects/ActionStatus";

@CommandHandler(UpdateActionStatusCommand)
export class UpdateActionStatusHandler
  implements ICommandHandler<UpdateActionStatusCommand>
{
  constructor(
    @Inject(REMEDIATION_ACTION_REPOSITORY)
    private readonly actionRepo: IRemediationActionRepository,
    @Inject(REMEDIATION_PLAN_REPOSITORY)
    private readonly planRepo: IRemediationPlanRepository,
  ) {}

  async execute(command: UpdateActionStatusCommand) {
    const plan = await this.planRepo.findById(
      command.planId,
      command.organizationId,
    );
    if (!plan) throw new NotFoundException(`Plan ${command.planId} not found`);
    const action = await this.actionRepo.findById(command.actionId);
    if (!action || action.planId !== command.planId) throw new NotFoundException(`Action ${command.actionId} not found`);
    action.updateStatus(command.status as ActionStatus, command.failureReason);
    return this.actionRepo.update(action);
  }
}
