import { EventsHandler, IEventHandler, CommandBus } from "@nestjs/cqrs";
import { Inject, Logger } from "@nestjs/common";
import { AnomalyDetectedEvent } from "../../../anomaly-detection/domain/events/AnomalyDetected.event";
import { GenerateRemediationPlanCommand } from "../commands/GenerateRemediationPlan.command";
import { REMEDIATION_PLAN_REPOSITORY } from "../../domain/repositories/IRemediationPlanRepository";
import type { IRemediationPlanRepository } from "../../domain/repositories/IRemediationPlanRepository";
import { TriggerType } from "../../domain/value-objects/TriggerType";

@EventsHandler(AnomalyDetectedEvent)
export class OnAnomalyDetectedHandler implements IEventHandler<AnomalyDetectedEvent> {
  private readonly logger = new Logger(OnAnomalyDetectedHandler.name);

  constructor(
    private readonly commandBus: CommandBus,
    @Inject(REMEDIATION_PLAN_REPOSITORY)
    private readonly planRepo: IRemediationPlanRepository,
  ) {}

  async handle(event: AnomalyDetectedEvent): Promise<void> {
    if (event.severity !== "critical") return;

    try {
      const existing = await this.planRepo.findPendingByTriggerSource(
        event.organizationId,
        event.detectionRuleId,
      );
      if (existing) {
        this.logger.debug(
          `Remediation plan already exists for anomaly ${event.detectionRuleId}, skipping`,
        );
        return;
      }

      await this.commandBus.execute(
        new GenerateRemediationPlanCommand({
          organizationId: event.organizationId,
          triggerType: TriggerType.ANOMALY,
          triggerSourceId: event.detectionRuleId,
          triggerContext: {
            metricName: event.metricName,
            signalType: event.signalType,
            anomalyScore: event.anomalyScore,
            severity: event.severity,
            observedValue: event.observedValue,
            expectedValue: event.expectedValue,
            timestamp: event.timestamp,
          },
        }),
      );
    } catch (error) {
      this.logger.error(
        `Failed to generate remediation plan for anomaly: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }
}
