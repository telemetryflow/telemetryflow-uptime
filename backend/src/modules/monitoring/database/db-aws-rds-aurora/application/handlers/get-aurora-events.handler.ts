import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { GetAuroraEventsQuery } from "../queries/get-aurora-events.query";
import { TypeormAuroraClusterRepository } from "../../infrastructure/persistence/repositories/typeorm-aurora-cluster.repository";
import { AuroraClickHouseService } from "../../infrastructure/services/AuroraClickHouse.service";

@QueryHandler(GetAuroraEventsQuery)
export class GetAuroraEventsHandler implements IQueryHandler<GetAuroraEventsQuery> {
  constructor(
    private readonly clusterRepo: TypeormAuroraClusterRepository,
    private readonly chService: AuroraClickHouseService,
  ) {}

  async execute(query: GetAuroraEventsQuery) {
    const cluster = await this.clusterRepo.findById(query.clusterId);
    if (!cluster || cluster.organizationId !== query.organizationId) {
      return { events: [], total: 0, page: query.page ?? 1, limit: query.limit ?? 20, totalPages: 0 };
    }

    const result = await this.chService.queryEvents({
      organizationId: query.organizationId,
      clusterIdentifier: cluster.clusterIdentifier,
      eventType: query.eventType,
      from: query.from,
      to: query.to,
      page: query.page,
      limit: query.limit,
    });

    const limit = query.limit ?? 20;

    return {
      cluster_id: query.clusterId,
      cluster_identifier: cluster.clusterIdentifier,
      events: result.events.map((e) => ({
        timestamp: e.timestamp,
        eventType: e.eventType,
        eventData: e.eventData,
        severity: e.severity,
      })),
      total: result.total,
      page: query.page ?? 1,
      limit,
      totalPages: Math.ceil(result.total / limit),
    };
  }
}
