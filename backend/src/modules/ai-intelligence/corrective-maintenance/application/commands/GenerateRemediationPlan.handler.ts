import { CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, Logger } from "@nestjs/common";
import { v4 as uuidv4 } from "uuid";
import { GenerateRemediationPlanCommand } from "./GenerateRemediationPlan.command";
import { REMEDIATION_PLAN_REPOSITORY } from "../../domain/repositories/IRemediationPlanRepository";
import { REMEDIATION_ACTION_REPOSITORY } from "../../domain/repositories/IRemediationActionRepository";
import type { IRemediationPlanRepository } from "../../domain/repositories/IRemediationPlanRepository";
import type { IRemediationActionRepository } from "../../domain/repositories/IRemediationActionRepository";
import { RemediationPlan } from "../../domain/aggregates/RemediationPlan";
import { RemediationAction } from "../../domain/entities/RemediationAction";
import { PlanStatus } from "../../domain/value-objects/PlanStatus";
import { LLMRemediationService } from "../services/LLMRemediation.service";
import { PlanNotificationService } from "../../infrastructure/services/PlanNotification.service";

@CommandHandler(GenerateRemediationPlanCommand)
export class GenerateRemediationPlanHandler
  implements ICommandHandler<GenerateRemediationPlanCommand>
{
  private readonly logger = new Logger(GenerateRemediationPlanHandler.name);

  constructor(
    @Inject(REMEDIATION_PLAN_REPOSITORY)
    private readonly planRepo: IRemediationPlanRepository,
    @Inject(REMEDIATION_ACTION_REPOSITORY)
    private readonly actionRepo: IRemediationActionRepository,
    private readonly llmRemediation: LLMRemediationService,
    private readonly planNotification: PlanNotificationService,
  ) {}

  async execute(command: GenerateRemediationPlanCommand) {
    const { payload } = command;
    const output = await this.llmRemediation.generateRemediation(
      payload.triggerContext ?? {},
    );

    const planId = uuidv4();
    const plan = new RemediationPlan({
      id: planId,
      organizationId: payload.organizationId,
      workspaceId: payload.workspaceId,
      triggerType: payload.triggerType,
      triggerSourceId: payload.triggerSourceId,
      triggerContext: payload.triggerContext,
      title: output.title,
      description: output.description,
      rootCauseHypothesis: output.root_cause_hypothesis,
      riskLevel: output.risk_level,
      status: PlanStatus.PROPOSED,
      llmProviderId: output.llm_provider_id,
      llmModel: output.llm_model,
      llmTokensUsed: output.llm_tokens_used,
      llmLatencyMs: output.llm_latency_ms,
      notifyOnCreate: payload.notifyOnCreate ?? true,
    });

    const saved = await this.planRepo.save(plan);

    const actions = output.actions.map(
      (a, idx) =>
        new RemediationAction({
          id: uuidv4(),
          planId: planId,
          sequenceOrder: idx + 1,
          actionType: a.action_type as any,
          title: a.title,
          description: a.description,
          parameters: a.parameters,
          status: "pending",
        }),
    );

    await this.actionRepo.saveMany(actions);

    this.logger.log(
      `Remediation plan generated: ${planId} (${output.actions.length} actions)`,
    );

    await this.planNotification.notifyProposed(saved);

    return saved;
  }
}
