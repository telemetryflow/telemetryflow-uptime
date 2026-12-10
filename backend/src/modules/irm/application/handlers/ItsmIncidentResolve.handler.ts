import { EventsHandler, IEventHandler } from "@nestjs/cqrs";
import { Inject, Logger } from "@nestjs/common";
import { AlertResolvedEvent } from "@/modules/alerting/domain/events/AlertResolved.event";
import {
  INCIDENT_REPOSITORY,
  IIncidentRepository,
} from "../../domain/repositories/IIncidentRepository";
import { IncidentStatus } from "../../domain/aggregates/Incident";
import { ItsmSyncService } from "../services/ItsmSyncService";

/**
 * IRM Wave 6 — outbound ITSM resolution. Bridges off the alerting-published
 * AlertResolvedEvent (the Incident aggregate emits no events). Resolves the
 * external ticket(s) for the REAL IRM incident that folded this alert instance.
 * Log-only failures — alert resolution must never be rolled back by ticket sync.
 */
@EventsHandler(AlertResolvedEvent)
export class ItsmIncidentResolveHandler
  implements IEventHandler<AlertResolvedEvent>
{
  private readonly logger = new Logger(ItsmIncidentResolveHandler.name);

  constructor(
    private readonly itsmSync: ItsmSyncService,
    @Inject(INCIDENT_REPOSITORY)
    private readonly incidents: IIncidentRepository,
  ) {}

  async handle(event: AlertResolvedEvent): Promise<void> {
    try {
      const { items } = await this.incidents.findByOrganization(
        event.organizationId,
        {
          pageSize: 500,
          status: [
            IncidentStatus.OPEN,
            IncidentStatus.ACKNOWLEDGED,
            IncidentStatus.RESOLVED,
          ],
        },
      );
      const incident = items.find((i) =>
        i.alertInstanceIds.includes(event.alertInstanceId),
      );
      if (!incident) return;
      await this.itsmSync.resolveIncident(
        incident.id,
        incident.organizationId,
        event.resolution || "Resolved by TelemetryFlow IRM",
      );
    } catch (error) {
      this.logger.warn(
        `ITSM outbound resolve failed for alert ${event.alertInstanceId}: ${
          error instanceof Error ? error.message : "unknown"
        }`,
      );
    }
  }
}
