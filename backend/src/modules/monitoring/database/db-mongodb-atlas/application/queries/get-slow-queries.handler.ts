import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { GetSlowQueriesQuery } from "./get-slow-queries.query";
import {
  AtlasQueriesClickhouseRepository,
  AtlasSlowQueryResult,
} from "../../infrastructure/persistence/repositories/AtlasQueriesClickhouseRepository";

export interface GetSlowQueriesResult {
  connectionId: string;
  clusterName?: string;
  from: string;
  to: string;
  threshold?: number;
  items: AtlasSlowQueryResult[];
  total: number;
  page: number;
  limit: number;
}

@QueryHandler(GetSlowQueriesQuery)
export class GetSlowQueriesHandler
  implements IQueryHandler<GetSlowQueriesQuery, GetSlowQueriesResult>
{
  constructor(private readonly queriesRepo: AtlasQueriesClickhouseRepository) {}

  async execute(query: GetSlowQueriesQuery): Promise<GetSlowQueriesResult> {
    const now = new Date();
    const from = query.from ?? new Date(now.getTime() - 24 * 60 * 60 * 1000); // default: 24h ago
    const to = query.to ?? now;
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const { items, total } = await this.queriesRepo.querySlowQueries({
      connectionId: query.connectionId,
      organizationId: query.orgId,
      clusterName: query.clusterName,
      namespace: query.namespace,
      from,
      to,
      threshold: query.threshold,
      page,
      limit,
    });

    return {
      connectionId: query.connectionId,
      clusterName: query.clusterName,
      from: from.toISOString(),
      to: to.toISOString(),
      threshold: query.threshold,
      items,
      total,
      page,
      limit,
    };
  }
}
