import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { GetTopSQLQuery } from "../queries/get-top-sql.query";
import { TypeormAuroraClusterRepository } from "../../infrastructure/persistence/repositories/typeorm-aurora-cluster.repository";
import { AuroraClickHouseService } from "../../infrastructure/services/AuroraClickHouse.service";

@QueryHandler(GetTopSQLQuery)
export class GetTopSQLHandler implements IQueryHandler<GetTopSQLQuery> {
  constructor(
    private readonly clusterRepo: TypeormAuroraClusterRepository,
    private readonly chService: AuroraClickHouseService,
  ) {}

  async execute(query: GetTopSQLQuery) {
    const cluster = await this.clusterRepo.findById(query.clusterId);
    if (!cluster || cluster.organizationId !== query.organizationId) {
      return { queries: [] };
    }

    const records = await this.chService.queryTopSQL({
      organizationId: query.organizationId,
      clusterIdentifier: cluster.clusterIdentifier,
      from: query.from,
      to: query.to,
      limit: query.limit ?? 25,
    });

    return {
      cluster_id: query.clusterId,
      cluster_identifier: cluster.clusterIdentifier,
      from: query.from.toISOString(),
      to: query.to.toISOString(),
      queries: records.map((r) => ({
        timestamp: r.timestamp,
        instanceIdentifier: r.instanceIdentifier,
        sqlDigest: r.sqlDigest,
        sqlText: r.sqlText,
        waitEvent: r.waitEvent,
        waitEventType: r.waitEventType,
        loadAas: r.loadAas,
        callsPerSecond: r.callsPerSecond,
        avgLatencyMs: r.avgLatencyMs,
        rowsExamined: r.rowsExamined,
        rowsSent: r.rowsSent,
        dbUser: r.dbUser,
      })),
    };
  }
}
