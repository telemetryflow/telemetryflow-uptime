import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { GetWaitEventsQuery } from "../queries/get-wait-events.query";
import { TypeormAuroraClusterRepository } from "../../infrastructure/persistence/repositories/typeorm-aurora-cluster.repository";
import { AuroraClickHouseService } from "../../infrastructure/services/AuroraClickHouse.service";

@QueryHandler(GetWaitEventsQuery)
export class GetWaitEventsHandler implements IQueryHandler<GetWaitEventsQuery> {
  constructor(
    private readonly clusterRepo: TypeormAuroraClusterRepository,
    private readonly chService: AuroraClickHouseService,
  ) {}

  async execute(query: GetWaitEventsQuery) {
    const cluster = await this.clusterRepo.findById(query.clusterId);
    if (!cluster || cluster.organizationId !== query.organizationId) {
      return { events: [] };
    }

    const records = await this.chService.queryWaitEvents({
      organizationId: query.organizationId,
      clusterIdentifier: cluster.clusterIdentifier,
      from: query.from,
      to: query.to,
    });

    const auroraStorageEvents = new Set([
      "Aurora storage",
      "Aurora storage read",
      "Aurora storage write",
      "Aurora storage sync",
      "Aurora redo",
      "Storage",
    ]);

    return {
      cluster_id: query.clusterId,
      cluster_identifier: cluster.clusterIdentifier,
      from: query.from.toISOString(),
      to: query.to.toISOString(),
      events: records.map((r) => ({
        waitEvent: r.waitEvent,
        waitEventType: r.waitEventType,
        totalLoad: r.totalLoad,
        pct: r.pct,
        isAuroraStorage: auroraStorageEvents.has(r.waitEvent),
      })),
    };
  }
}
