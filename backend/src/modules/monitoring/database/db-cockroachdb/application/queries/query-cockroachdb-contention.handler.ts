import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Injectable } from "@nestjs/common";
import { QueryCockroachdbContentionQuery } from "./query-cockroachdb-contention.query";
import { CockroachdbQueriesRepository } from "../../infrastructure/persistence/repositories/cockroachdb-queries.repository";
import { ContentotionEvent } from "../../domain/repositories/ICockroachdbQueriesRepository";

export interface CockroachdbContentionResponse {
  instanceId: string;
  from: string;
  to: string;
  events: ContentotionEvent[];
}

@QueryHandler(QueryCockroachdbContentionQuery)
@Injectable()
export class QueryCockroachdbContentionHandler
  implements IQueryHandler<QueryCockroachdbContentionQuery>
{
  constructor(private readonly queriesRepo: CockroachdbQueriesRepository) {}

  async execute(query: QueryCockroachdbContentionQuery): Promise<CockroachdbContentionResponse> {
    const { instanceId, organizationId, from, to } = query;

    const events = await this.queriesRepo.queryContentionEvents(
      organizationId,
      instanceId,
      from,
      to,
    );

    return {
      instanceId,
      from: from.toISOString(),
      to: to.toISOString(),
      events,
    };
  }
}
