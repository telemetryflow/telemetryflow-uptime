import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Injectable } from "@nestjs/common";
import { QueryCockroachdbQueriesQuery } from "./query-cockroachdb-queries.query";
import { CockroachdbQueriesRepository } from "../../infrastructure/persistence/repositories/cockroachdb-queries.repository";
import { QueryFingerprint } from "../../domain/repositories/ICockroachdbQueriesRepository";

export interface CockroachdbQueriesResponse {
  instanceId: string;
  from: string;
  to: string;
  stats: QueryFingerprint[];
}

@QueryHandler(QueryCockroachdbQueriesQuery)
@Injectable()
export class QueryCockroachdbQueriesHandler
  implements IQueryHandler<QueryCockroachdbQueriesQuery>
{
  constructor(private readonly queriesRepo: CockroachdbQueriesRepository) {}

  async execute(query: QueryCockroachdbQueriesQuery): Promise<CockroachdbQueriesResponse> {
    const { instanceId, organizationId, from, to, sort, limit } = query;

    const stats = await this.queriesRepo.queryTopStatements(
      organizationId,
      instanceId,
      from,
      to,
      sort,
      limit,
    );

    return {
      instanceId,
      from: from.toISOString(),
      to: to.toISOString(),
      stats,
    };
  }
}
