import { EventsHandler, IEventHandler } from "@nestjs/cqrs";
import { Logger } from "@nestjs/common";
import { AlertResolvedEvent } from "@/modules/alerting/domain/events/AlertResolved.event";
import { PostmortemService } from "../services/Postmortem.service";

/**
 * IRM auto-postmortem: on alert resolution, draft a postmortem when the incident
 * was firing long enough (threshold enforced inside PostmortemService).
 * Subscribes to the alerting-published AlertResolvedEvent. Log-only failures —
 * resolution must never be rolled back by drafting problems.
 */
@EventsHandler(AlertResolvedEvent)
export class AlertResolvedHandler implements IEventHandler<AlertResolvedEvent> {
  private readonly logger = new Logger(AlertResolvedHandler.name);

  constructor(private readonly postmortemService: PostmortemService) {}

  async handle(event: AlertResolvedEvent): Promise<void> {
    try {
      await this.postmortemService.autoDraftOnResolve(
        event.alertInstanceId,
        event.organizationId,
      );
    } catch (error) {
      this.logger.warn(
        `Postmortem auto-draft failed for incident ${event.alertInstanceId}: ${
          error instanceof Error ? error.message : "unknown"
        }`,
      );
    }
  }
}
