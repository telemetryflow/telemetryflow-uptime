import { EventsHandler, IEventHandler } from "@nestjs/cqrs";
import { Logger } from "@nestjs/common";
import { AlertTriggeredEvent } from "@/modules/alerting/domain/events/AlertTriggered.event";
import { SubscriptionService } from "@/modules/subscription/infrastructure/services/SubscriptionService";
import { RcaAnalysisService } from "../services/RcaAnalysis.service";
import { IncidentCorrelationService } from "../services/IncidentCorrelation.service";

const IRM_FEATURE = "incident_response";

/**
 * IRM reaction to a firing alert (decoupled — subscribes to the alerting-published
 * AlertTriggeredEvent, no scheduler→irm import). Two responsibilities:
 *
 *  1. Incident correlation (EVERY severity, EVERY signal incl. logs): fold the
 *     firing alert instances into a first-class IRM incident so it surfaces on the
 *     Incidents page. Entitlement-gated on "incident_response" — the correlated
 *     IRM incident is the enterprise enrichment, so non-entitled orgs get no
 *     auto-created IRM incident (the base alert-instance feed is unaffected).
 *  2. Auto-RCA (CRITICAL only): generate an LLM root-cause analysis. The service
 *     is idempotent (skips when a generating/completed RCA already exists).
 *
 * Failures in each step are isolated so one never blocks the other.
 */
@EventsHandler(AlertTriggeredEvent)
export class AlertTriggeredHandler implements IEventHandler<AlertTriggeredEvent> {
  private readonly logger = new Logger(AlertTriggeredHandler.name);

  constructor(
    private readonly rcaAnalysisService: RcaAnalysisService,
    private readonly incidentCorrelationService: IncidentCorrelationService,
    private readonly subscriptions: SubscriptionService,
  ) {}

  async handle(event: AlertTriggeredEvent): Promise<void> {
    // 1. Correlate EVERY firing alert (any severity, any signal incl. logs) into
    //    a first-class IRM incident — gated behind the enterprise entitlement.
    try {
      const entitled = await this.subscriptions.hasFeature(
        event.organizationId,
        IRM_FEATURE,
      );
      if (entitled) {
        const result = await this.incidentCorrelationService.correlate(
          event.organizationId,
        );
        this.logger.debug(
          `Correlated alert ${event.alertInstanceId} for org ${event.organizationId}: ` +
            `created=${result.created} updated=${result.updated} active=${result.activeAlerts}`,
        );
      }
    } catch (error) {
      this.logger.warn(
        `Incident correlation failed for org ${event.organizationId}: ${
          error instanceof Error ? error.message : "unknown"
        }`,
      );
    }

    // 2. Auto-RCA stays CRITICAL-only.
    if (String(event.severity).toLowerCase() !== "critical") return;
    try {
      await this.rcaAnalysisService.generateForIncident(
        event.alertInstanceId,
        event.organizationId,
        "system",
        "auto",
      );
    } catch (error) {
      this.logger.warn(
        `Auto-RCA failed for incident ${event.alertInstanceId}: ${
          error instanceof Error ? error.message : "unknown"
        }`,
      );
    }
  }
}
