/**
 * AI Observability — LLM Metrics Dashboard query handlers.
 *
 * Thin CQRS handlers delegating to the metrics read repository. Read path only.
 */
import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import {
  AI_OBS_METRICS_REPOSITORY,
  type IAiObsMetricsRepository,
} from "../../domain/repositories/IAiObsMetricsRepository";
import {
  GetAiObsTimeseriesQuery,
  GetAiObsModelBreakdownQuery,
  GetAiObsTokenDetailsQuery,
  GetAiObsAnnotationScoresQuery,
  GetAiObsAttributeCardinalityQuery,
  GetAiObsAnomaliesQuery,
} from "../queries/AiObsMetricsQueries";

@QueryHandler(GetAiObsTimeseriesQuery)
export class GetAiObsTimeseriesHandler
  implements IQueryHandler<GetAiObsTimeseriesQuery>
{
  constructor(
    @Inject(AI_OBS_METRICS_REPOSITORY)
    private readonly repo: IAiObsMetricsRepository,
  ) {}

  async execute(query: GetAiObsTimeseriesQuery) {
    return this.repo.getTimeseries({
      organizationId: query.organizationId,
      from: query.from,
      to: query.to,
      intervalSec: query.intervalSec,
      agentSlug: query.agentSlug,
    });
  }
}

@QueryHandler(GetAiObsModelBreakdownQuery)
export class GetAiObsModelBreakdownHandler
  implements IQueryHandler<GetAiObsModelBreakdownQuery>
{
  constructor(
    @Inject(AI_OBS_METRICS_REPOSITORY)
    private readonly repo: IAiObsMetricsRepository,
  ) {}

  async execute(query: GetAiObsModelBreakdownQuery) {
    return this.repo.getModelBreakdown(
      query.organizationId,
      query.from,
      query.to,
      query.limit,
    );
  }
}

@QueryHandler(GetAiObsTokenDetailsQuery)
export class GetAiObsTokenDetailsHandler
  implements IQueryHandler<GetAiObsTokenDetailsQuery>
{
  constructor(
    @Inject(AI_OBS_METRICS_REPOSITORY)
    private readonly repo: IAiObsMetricsRepository,
  ) {}

  async execute(query: GetAiObsTokenDetailsQuery) {
    return this.repo.getTokenDetails(query.organizationId, query.from, query.to);
  }
}

@QueryHandler(GetAiObsAnnotationScoresQuery)
export class GetAiObsAnnotationScoresHandler
  implements IQueryHandler<GetAiObsAnnotationScoresQuery>
{
  constructor(
    @Inject(AI_OBS_METRICS_REPOSITORY)
    private readonly repo: IAiObsMetricsRepository,
  ) {}

  async execute(query: GetAiObsAnnotationScoresQuery) {
    return this.repo.getAnnotationScores(
      query.organizationId,
      query.from,
      query.to,
    );
  }
}

@QueryHandler(GetAiObsAttributeCardinalityQuery)
export class GetAiObsAttributeCardinalityHandler
  implements IQueryHandler<GetAiObsAttributeCardinalityQuery>
{
  constructor(
    @Inject(AI_OBS_METRICS_REPOSITORY)
    private readonly repo: IAiObsMetricsRepository,
  ) {}

  async execute(query: GetAiObsAttributeCardinalityQuery) {
    return this.repo.getAttributeCardinality(
      query.organizationId,
      query.from,
      query.to,
    );
  }
}

@QueryHandler(GetAiObsAnomaliesQuery)
export class GetAiObsAnomaliesHandler
  implements IQueryHandler<GetAiObsAnomaliesQuery>
{
  constructor(
    @Inject(AI_OBS_METRICS_REPOSITORY)
    private readonly repo: IAiObsMetricsRepository,
  ) {}

  async execute(query: GetAiObsAnomaliesQuery) {
    return this.repo.getAnomalies(query.organizationId, query.from, query.to);
  }
}

export const AiObsMetricsQueryHandlers = [
  GetAiObsTimeseriesHandler,
  GetAiObsModelBreakdownHandler,
  GetAiObsTokenDetailsHandler,
  GetAiObsAnnotationScoresHandler,
  GetAiObsAttributeCardinalityHandler,
  GetAiObsAnomaliesHandler,
];
