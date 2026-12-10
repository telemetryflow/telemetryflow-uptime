import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, Logger, NotFoundException } from "@nestjs/common";
import { FailRemediationPlanCommand } from "./FailRemediationPlan.command";
import { REMEDIATION_PLAN_REPOSITORY } from "../../domain/repositories/IRemediationPlanRepository";
import type { IRemediationPlanRepository } from "../../domain/repositories/IRemediationPlanRepository";
import { PlanNotificationService } from "../../infrastructure/services/PlanNotification.service";
import { ALERT_INSTANCE_REPOSITORY } from "../../../../alerting/domain/repositories/IAlertInstanceRepository";
import type { IAlertInstanceRepository } from "../../../../alerting/domain/repositories/IAlertInstanceRepository";
import { AlertInstance } from "../../../../alerting/domain/aggregates/AlertInstance";
import { AlertSeverity } from "../../../../alerting/domain/value-objects/AlertCondition";

@CommandHandler(FailRemediationPlanCommand)
export class FailRemediationPlanHandler
  implements ICommandHandler<FailRemediationPlanCommand>
{
  private readonly logger = new Logger(FailRemediationPlanHandler.name);

  constructor(
    @Inject(REMEDIATION_PLAN_REPOSITORY)
    private readonly planRepo: IRemediationPlanRepository,
    @Inject(ALERT_INSTANCE_REPOSITORY)
    private readonly alertInstanceRepo: IAlertInstanceRepository,
    private readonly planNotification: PlanNotificationService,
  ) {}

  async execute(command: FailRemediationPlanCommand) {
    const plan = await this.planRepo.findById(command.planId, command.organizationId);
    if (!plan) throw new NotFoundException(`Remediation plan ${command.planId} not found`);
    plan.fail(command.reason);
    const updated = await this.planRepo.update(plan);

    await this.planNotification.notifyFailed(updated, command.reason);

    try {
      const alert = AlertInstance.create({
        alertRuleId: `remediation-failure-${plan.id}`,
        organizationId: plan.organizationId,
        workspaceId: plan.workspaceId,
        severity: AlertSeverity.CRITICAL,
        title: `Remediation Failed: ${plan.title}`,
        description: command.reason,
        currentValue: 1,
        threshold: 0,
        labels: { planId: plan.id, triggerType: plan.triggerType },
      });
      await this.alertInstanceRepo.save(alert);
    } catch (err) {
      this.logger.warn(
        `Failed to create alert instance for failed plan ${plan.id}: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    return updated;
  }
}
