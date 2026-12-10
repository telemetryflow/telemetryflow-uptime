import { EventsHandler, IEventHandler } from "@nestjs/cqrs";
import { Inject, Logger } from "@nestjs/common";
import { AlertTriggeredEvent } from "@/modules/alerting/domain/events/AlertTriggered.event";
import {
  INCIDENT_REPOSITORY,
  IIncidentRepository,
} from "../../domain/repositories/IIncidentRepository";
import { IncidentStatus } from "../../domain/aggregates/Incident";
import { ItsmSyncService } from "../services/ItsmSyncService";

/**
 * IRM Wave 6 — outbound ITSM push on incident creation/escalation.
 *
 * The Incident aggregate is hand-rolled and emits no domain events, so — exactly
 * like the existing AlertTriggered/AlertResolved handlers in this module — we
 * bridge off the alerting-published AlertTriggeredEvent. We resolve the REAL IRM
 * incident that folded this alert instance (so the sync record keys on the true
 * incident id, keeping inbound webhooks consistent), then create/update the
 * external ticket. Log-only failures — ticket sync must never break detection.
 */
@EventsHandler(AlertTriggeredEvent)
export class ItsmIncidentPushHandler
  implements IEventHandler<AlertTriggeredEvent>
{
  private readonly logger = new Logger(ItsmIncidentPushHandler.name);

  constructor(
    private readonly itsmSync: ItsmSyncService,
    @Inject(INCIDENT_REPOSITORY)
    private readonly incidents: IIncidentRepository,
  ) {}

  async handle(event: AlertTriggeredEvent): Promise<void> {
    try {
      const { items } = await this.incidents.findByOrganization(
        event.organizationId,
        {
          pageSize: 500,
          status: [IncidentStatus.OPEN, IncidentStatus.ACKNOWLEDGED],
        },
      );
      const incident = items.find((i) =>
        i.alertInstanceIds.includes(event.alertInstanceId),
      );
      if (!incident) {
        // Correlation hasn't produced an incident yet — best-effort, skip.
        return;
      }
      await this.itsmSync.pushIncident({
        incidentId: incident.id,
        organizationId: incident.organizationId,
        title: incident.title,
        description: event.description || event.title,
        severity: incident.severity,
        status: incident.status,
      });
    } catch (error) {
      this.logger.warn(
        `ITSM outbound push failed for alert ${event.alertInstanceId}: ${
          error instanceof Error ? error.message : "unknown"
        }`,
      );
    }
  }
}
