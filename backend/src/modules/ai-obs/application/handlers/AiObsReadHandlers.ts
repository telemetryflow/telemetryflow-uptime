/**
 * AI Observability — read-side query handlers (Wave 3).
 *
 * Thin CQRS handlers delegating to the ClickHouse read repository. No domain
 * mutation — read path only.
 */
import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import {
  AI_OBS_READ_REPOSITORY,
  type IAiObsReadRepository,
} from "../../domain/repositories/IAiObsReadRepository";
import {
  GetAiObsOverviewQuery,
  ListLlmTracesQuery,
  GetLlmTraceByIdQuery,
  GetLlmTraceSpansQuery,
} from "../queries/AiObsQueries";

@QueryHandler(GetAiObsOverviewQuery)
export class GetAiObsOverviewHandler
  implements IQueryHandler<GetAiObsOverviewQuery>
{
  constructor(
    @Inject(AI_OBS_READ_REPOSITORY)
    private readonly repo: IAiObsReadRepository,
  ) {}

  async execute(query: GetAiObsOverviewQuery) {
    return this.repo.getOverview(query.organizationId, query.from, query.to);
  }
}

@QueryHandler(ListLlmTracesQuery)
export class ListLlmTracesHandler
  implements IQueryHandler<ListLlmTracesQuery>
{
  constructor(
    @Inject(AI_OBS_READ_REPOSITORY)
    private readonly repo: IAiObsReadRepository,
  ) {}

  async execute(query: ListLlmTracesQuery) {
    return this.repo.listTraces({
      organizationId: query.organizationId,
      from: query.from,
      to: query.to,
      limit: query.limit,
      offset: query.offset,
      search: query.search,
      status: query.status,
      model: query.model,
    });
  }
}

@QueryHandler(GetLlmTraceByIdQuery)
export class GetLlmTraceByIdHandler
  implements IQueryHandler<GetLlmTraceByIdQuery>
{
  constructor(
    @Inject(AI_OBS_READ_REPOSITORY)
    private readonly repo: IAiObsReadRepository,
  ) {}

  async execute(query: GetLlmTraceByIdQuery) {
    return this.repo.getTraceById(
      query.traceId,
      query.organizationId,
      query.from,
      query.to,
    );
  }
}

@QueryHandler(GetLlmTraceSpansQuery)
export class GetLlmTraceSpansHandler
  implements IQueryHandler<GetLlmTraceSpansQuery>
{
  constructor(
    @Inject(AI_OBS_READ_REPOSITORY)
    private readonly repo: IAiObsReadRepository,
  ) {}

  async execute(query: GetLlmTraceSpansQuery) {
    return this.repo.getTraceSpans(
      query.traceId,
      query.organizationId,
      query.from,
      query.to,
    );
  }
}

export const AiObsReadQueryHandlers = [
  GetAiObsOverviewHandler,
  ListLlmTracesHandler,
  GetLlmTraceByIdHandler,
  GetLlmTraceSpansHandler,
];
