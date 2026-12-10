import { EventsHandler, IEventHandler } from "@nestjs/cqrs";
import { Logger } from "@nestjs/common";
import { AuroraClickHouseService } from "../../infrastructure/services/AuroraClickHouse.service";
import { AuroraScalingEvent } from "../../domain/events/aurora-scaling-event.event";

@EventsHandler(AuroraScalingEvent)
export class AuroraScalingEventHandler implements IEventHandler<AuroraScalingEvent> {
  private readonly logger = new Logger(AuroraScalingEventHandler.name);

  constructor(private readonly chService: AuroraClickHouseService) {}

  async handle(event: AuroraScalingEvent) {
    this.logger.log(
      `Aurora scaling event: cluster=${event.clusterIdentifier} ` +
      `instance=${event.instanceIdentifier} ${event.previousAcu} -> ${event.currentAcu}`,
    );

    const severity: string = event.direction === "scale-up" ? "warning" : "info";

    await this.chService.insertEvents([
      {
        timestamp: new Date().toISOString(),
        organization_id: event.organizationId,
        cluster_identifier: event.clusterIdentifier,
        event_type: "scaling",
        event_data: JSON.stringify({
          instanceIdentifier: event.instanceIdentifier,
          previousAcu: event.previousAcu,
          currentAcu: event.currentAcu,
          direction: event.direction,
        }),
        severity,
      },
    ]);
  }
}
