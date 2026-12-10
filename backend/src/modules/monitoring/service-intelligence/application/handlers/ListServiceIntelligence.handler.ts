import { QueryHandler, IQueryHandler, QueryBus } from "@nestjs/cqrs";
import { Logger } from "@nestjs/common";
import { GetServiceTopologyQuery } from "@/modules/query/application/queries";
import { ListServiceIntelligenceQuery } from "../queries/ListServiceIntelligence.query";

/**
 * List Service Intelligence Handler — Phase 1 (Discover Services).
 *
 * DELEGATES to the existing GetServiceTopologyQuery (ClickHouse trace-first
 * discovery + PostgreSQL catalog enrichment) through the QueryBus and returns
 * only { services, summary }. No new ClickHouse SQL is written here — the whole
 * discovery/RED-metric computation is reused from Service Map.
 */
@QueryHandler(ListServiceIntelligenceQuery)
export class ListServiceIntelligenceHandler
  implements IQueryHandler<ListServiceIntelligenceQuery>
{
  private readonly logger = new Logger(ListServiceIntelligenceHandler.name);

  constructor(private readonly queryBus: QueryBus) {}

  async execute(query: ListServiceIntelligenceQuery) {
    const topology = await this.queryBus.execute(
      new GetServiceTopologyQuery(query.tenantContext),
    );

    const services = topology?.services ?? [];
    const summary = topology?.summary ?? {
      totalServices: 0,
      healthyServices: 0,
      degradedServices: 0,
      unhealthyServices: 0,
      totalDependencies: 0,
      criticalPathDependencies: 0,
      avgRequestRate: 0,
      avgErrorRate: 0,
      avgLatency: 0,
    };

    this.logger.debug(
      `Service Intelligence: returning ${services.length} service(s)`,
    );

    return { services, summary };
  }
}
