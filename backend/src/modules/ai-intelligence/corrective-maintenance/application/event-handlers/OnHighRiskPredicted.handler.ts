import { EventsHandler, IEventHandler, CommandBus } from "@nestjs/cqrs";
import { Inject, Logger } from "@nestjs/common";
import { HighRiskPredictedEvent } from "../../../predictive-maintenance/domain/events/HighRiskPredicted.event";
import { GenerateRemediationPlanCommand } from "../commands/GenerateRemediationPlan.command";
import { REMEDIATION_PLAN_REPOSITORY } from "../../domain/repositories/IRemediationPlanRepository";
import type { IRemediationPlanRepository } from "../../domain/repositories/IRemediationPlanRepository";
import { TriggerType } from "../../domain/value-objects/TriggerType";

@EventsHandler(HighRiskPredictedEvent)
export class OnHighRiskPredictedHandler implements IEventHandler<HighRiskPredictedEvent> {
  private readonly logger = new Logger(OnHighRiskPredictedHandler.name);

  constructor(
    private readonly commandBus: CommandBus,
    @Inject(REMEDIATION_PLAN_REPOSITORY)
    private readonly planRepo: IRemediationPlanRepository,
  ) {}

  async handle(event: HighRiskPredictedEvent): Promise<void> {
    if (event.failureProbability < 0.9) return;

    try {
      const existing = await this.planRepo.findPendingByTriggerSource(
        event.organizationId,
        event.predictionModelId,
      );
      if (existing) {
        this.logger.debug(
          `Remediation plan already exists for prediction ${event.predictionModelId}, skipping`,
        );
        return;
      }

      await this.commandBus.execute(
        new GenerateRemediationPlanCommand({
          organizationId: event.organizationId,
          triggerType: TriggerType.PREDICTION,
          triggerSourceId: event.predictionModelId,
          triggerContext: {
            resourceType: event.resourceType,
            resourceIdentifier: event.resourceIdentifier,
            failureProbability: event.failureProbability,
            horizon: event.horizon,
            healthScore: event.healthScore,
            healthStatus: event.healthStatus,
            timeToFailureSeconds: event.timeToFailureSeconds,
          },
        }),
      );
    } catch (error) {
      this.logger.error(
        `Failed to generate remediation plan for prediction: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }
}
