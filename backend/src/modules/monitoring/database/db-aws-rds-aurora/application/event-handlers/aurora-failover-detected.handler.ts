import { EventsHandler, IEventHandler } from "@nestjs/cqrs";
import { Logger } from "@nestjs/common";
import { AuroraClickHouseService } from "../../infrastructure/services/AuroraClickHouse.service";
import { AuroraFailoverDetectedEvent } from "../../domain/events/aurora-failover-detected.event";

@EventsHandler(AuroraFailoverDetectedEvent)
export class AuroraFailoverDetectedHandler implements IEventHandler<AuroraFailoverDetectedEvent> {
  private readonly logger = new Logger(AuroraFailoverDetectedHandler.name);

  constructor(private readonly chService: AuroraClickHouseService) {}

  async handle(event: AuroraFailoverDetectedEvent) {
    this.logger.warn(
      `Aurora failover detected: cluster=${event.clusterIdentifier} ` +
      `writer ${event.previousWriter} -> ${event.newWriter}`,
    );

    await this.chService.insertEvents([
      {
        timestamp: new Date().toISOString(),
        organization_id: event.organizationId,
        cluster_identifier: event.clusterIdentifier,
        event_type: "failover",
        event_data: JSON.stringify({
          clusterId: event.clusterId,
          previousWriter: event.previousWriter,
          newWriter: event.newWriter,
        }),
        severity: "critical",
      },
    ]);
  }
}
