import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { GetQueryExplainQuery } from '../queries/GetQueryExplain.query';
import {
  POSTGRES_QUERY_REPOSITORY,
  IPostgresQueryRepository,
} from '../../domain/repositories';

export interface QueryExplainResult {
  queryid: number;
  explainPlan: string;
}

@QueryHandler(GetQueryExplainQuery)
export class GetQueryExplainHandler
  implements IQueryHandler<GetQueryExplainQuery, QueryExplainResult>
{
  constructor(
    @Inject(POSTGRES_QUERY_REPOSITORY)
    private readonly queryRepo: IPostgresQueryRepository,
  ) {}

  async execute(query: GetQueryExplainQuery): Promise<QueryExplainResult> {
    // Fetch the latest query record which may contain the query text/fingerprint.
    // EXPLAIN plans are collected by the agent when collectionConfig.collectExplainPlans
    // is enabled and stored alongside query stats. For now, we look up the query
    // and return a placeholder — full explain integration requires an agent-side
    // collector enhancement.
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const result = await this.queryRepo.getQueryDetail({
      instanceId: query.instanceId,
      organizationId: query.organizationId,
      queryid: query.queryid,
      startTime: thirtyDaysAgo,
      endTime: now,
    });

    if (!result) {
      throw new NotFoundException(
        `Query ${query.queryid} not found for instance ${query.instanceId}`,
      );
    }

    // The explain plan is not yet stored in ClickHouse queries table.
    // Return the fingerprint as a reference; actual explain plans require
    // agent-side collection to be enabled and stored.
    return {
      queryid: query.queryid,
      explainPlan: result.fingerprint,
    };
  }
}
