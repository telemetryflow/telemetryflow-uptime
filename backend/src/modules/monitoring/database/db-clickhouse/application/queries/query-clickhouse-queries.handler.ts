import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Injectable } from "@nestjs/common";
import { QueryClickHouseQueriesQuery } from "./query-clickhouse-queries.query";
import { ClickHouseQueriesRepository } from "../../infrastructure/persistence/repositories/clickhouse-queries.repository";

export interface QueryStat {
  queryFingerprint: string;
  queryKind: string;
  totalCount: number;
  errorCount: number;
  errorRate: number;
  p50DurationMs: number;
  p95DurationMs: number;
  p99DurationMs: number;
  avgDurationMs: number;
  maxDurationMs: number;
  sumReadRows: number;
  sumReadBytes: number;
  sumMemoryUsage: number;
  maxMemoryUsage: number;
}

export interface QueryStatsResponse {
  instanceId: string;
  from: string;
  to: string;
  stats: QueryStat[];
}

@QueryHandler(QueryClickHouseQueriesQuery)
@Injectable()
export class QueryClickHouseQueriesHandler
  implements IQueryHandler<QueryClickHouseQueriesQuery>
{
  constructor(private readonly queriesRepo: ClickHouseQueriesRepository) {}

  async execute(query: QueryClickHouseQueriesQuery): Promise<QueryStatsResponse> {
    const { instanceId, organizationId, from, to, queryKind, limit } = query;

    const stats = await this.queriesRepo.queryAggregatedStats({
      instanceId,
      organizationId,
      from,
      to,
      queryKind,
      limit,
    });

    return {
      instanceId,
      from: from.toISOString(),
      to: to.toISOString(),
      stats,
    };
  }
}
