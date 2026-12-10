import { EventsHandler, IEventHandler } from "@nestjs/cqrs";
import { Inject, Logger, Optional } from "@nestjs/common";
import { createHash } from "crypto";
import { HighRiskPredictedEvent } from "../../domain/events/HighRiskPredicted.event";
import { ALERT_INSTANCE_REPOSITORY } from "@/modules/alerting/domain/repositories/IAlertInstanceRepository";
import type { IAlertInstanceRepository } from "@/modules/alerting/domain/repositories/IAlertInstanceRepository";
import { AlertInstance } from "@/modules/alerting/domain/aggregates/AlertInstance";
import { AlertSeverity } from "@/modules/alerting/domain/value-objects";

@EventsHandler(HighRiskPredictedEvent)
export class OnHighRiskPredictedHandler implements IEventHandler<HighRiskPredictedEvent> {
  private readonly logger = new Logger(OnHighRiskPredictedHandler.name);

  constructor(
    @Optional()
    @Inject(ALERT_INSTANCE_REPOSITORY)
    private readonly alertInstanceRepo?: IAlertInstanceRepository,
  ) {}

  async handle(event: HighRiskPredictedEvent): Promise<void> {
    if (!this.alertInstanceRepo) return;

    const day = new Date().toISOString().slice(0, 10);
    const fingerprint = createHash("sha256")
      .update(`${event.organizationId}:${event.predictionModelId}:${event.resourceIdentifier}:${event.horizon}:${day}`)
      .digest("hex");

    try {
      const existing = await this.alertInstanceRepo.findByFingerprint(fingerprint);
      if (existing) {
        this.logger.debug(`High-risk alert already firing for fingerprint ${fingerprint}, skipping`);
        return;
      }

      const ttfMinutes = event.timeToFailureSeconds
        ? Math.round(event.timeToFailureSeconds / 60)
        : null;

      const alertInstance = AlertInstance.create({
        alertRuleId: event.predictionModelId,
        organizationId: event.organizationId,
        severity: AlertSeverity.CRITICAL,
        title: `High Risk Prediction: ${event.resourceType} on ${event.resourceIdentifier}`,
        description: `Failure probability ${(event.failureProbability * 100).toFixed(1)}% within ${event.horizon}${ttfMinutes ? `. TTF: ${ttfMinutes} min.` : "."}`,
        currentValue: event.failureProbability * 100,
        threshold: event.alertThreshold * 100,
        labels: {
          resource_type: event.resourceType,
          algorithm: "prediction",
          horizon: event.horizon,
          health_status: event.healthStatus,
        },
        annotations: {
          ttf_minutes: ttfMinutes != null ? String(ttfMinutes) : "unknown",
          health_score: String(event.healthScore),
        },
      });

      await this.alertInstanceRepo.save(alertInstance);
      this.logger.log(`Created AlertInstance for high-risk prediction ${event.predictionModelId} on ${event.resourceIdentifier}`);
    } catch (error) {
      this.logger.error(`Failed to create alert for high-risk prediction: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}
