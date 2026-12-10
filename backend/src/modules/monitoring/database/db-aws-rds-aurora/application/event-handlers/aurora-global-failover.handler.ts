import { EventsHandler, IEventHandler } from "@nestjs/cqrs";
import { Logger } from "@nestjs/common";
import { AuroraClickHouseService } from "../../infrastructure/services/AuroraClickHouse.service";
import { AuroraGlobalFailoverEvent } from "../../domain/events/aurora-global-failover.event";

@EventsHandler(AuroraGlobalFailoverEvent)
export class AuroraGlobalFailoverHandler implements IEventHandler<AuroraGlobalFailoverEvent> {
  private readonly logger = new Logger(AuroraGlobalFailoverHandler.name);

  constructor(private readonly chService: AuroraClickHouseService) {}

  async handle(event: AuroraGlobalFailoverEvent) {
    this.logger.error(
      `Aurora GLOBAL failover: globalCluster=${event.globalClusterIdentifier} ` +
      `primary ${event.previousPrimaryRegion} -> ${event.newPrimaryRegion}`,
    );

    await this.chService.insertEvents([
      {
        timestamp: new Date().toISOString(),
        organization_id: event.organizationId,
        cluster_identifier: event.globalClusterIdentifier,
        event_type: "failover",
        event_data: JSON.stringify({
          type: "global_failover",
          globalClusterArn: event.globalClusterArn,
          previousPrimaryRegion: event.previousPrimaryRegion,
          newPrimaryRegion: event.newPrimaryRegion,
          rpoLagSeconds: 0,
        }),
        severity: "critical",
      },
    ]);
  }
}
