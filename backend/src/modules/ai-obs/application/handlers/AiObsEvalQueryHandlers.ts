/**
 * AI Observability — Evals & Datasets read-side query handlers (Wave 5).
 *
 * Thin CQRS handlers delegating to the PG / CH repositories. Read-only.
 */
import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import {
  AI_OBS_EVAL_REPOSITORY,
  AI_OBS_EVAL_SCORES_REPOSITORY,
  type IAiObsEvalRepository,
  type IAiObsEvalScoresRepository,
} from "../../domain/repositories/IAiObsEvalRepository";
import {
  ListDatasetsQuery,
  GetDatasetQuery,
  ListEvaluationsQuery,
  GetEvaluationQuery,
  ListEvalResultsQuery,
  GetEvalScoreDistributionQuery,
  ListAnnotationsQuery,
} from "../queries/AiObsEvalQueries";

@QueryHandler(ListDatasetsQuery)
export class ListDatasetsHandler implements IQueryHandler<ListDatasetsQuery> {
  constructor(
    @Inject(AI_OBS_EVAL_REPOSITORY)
    private readonly repo: IAiObsEvalRepository,
  ) {}
  async execute(q: ListDatasetsQuery) {
    return this.repo.listDatasets(q.organizationId, q.limit, q.offset, q.search);
  }
}

@QueryHandler(GetDatasetQuery)
export class GetDatasetHandler implements IQueryHandler<GetDatasetQuery> {
  constructor(
    @Inject(AI_OBS_EVAL_REPOSITORY)
    private readonly repo: IAiObsEvalRepository,
  ) {}
  async execute(q: GetDatasetQuery) {
    const dataset = await this.repo.getDatasetById(q.datasetId, q.organizationId);
    if (!dataset) return null;
    const examples = await this.repo.listExamples(
      q.datasetId,
      q.organizationId,
      q.exampleLimit,
      q.exampleOffset,
    );
    return { dataset, examples: examples.items, exampleTotal: examples.total };
  }
}

@QueryHandler(ListEvaluationsQuery)
export class ListEvaluationsHandler
  implements IQueryHandler<ListEvaluationsQuery>
{
  constructor(
    @Inject(AI_OBS_EVAL_REPOSITORY)
    private readonly repo: IAiObsEvalRepository,
  ) {}
  async execute(q: ListEvaluationsQuery) {
    return this.repo.listEvaluations(
      q.organizationId,
      q.limit,
      q.offset,
      q.search,
    );
  }
}

@QueryHandler(GetEvaluationQuery)
export class GetEvaluationHandler implements IQueryHandler<GetEvaluationQuery> {
  constructor(
    @Inject(AI_OBS_EVAL_REPOSITORY)
    private readonly repo: IAiObsEvalRepository,
  ) {}
  async execute(q: GetEvaluationQuery) {
    return this.repo.getEvaluationById(q.evaluationId, q.organizationId);
  }
}

@QueryHandler(ListEvalResultsQuery)
export class ListEvalResultsHandler
  implements IQueryHandler<ListEvalResultsQuery>
{
  constructor(
    @Inject(AI_OBS_EVAL_REPOSITORY)
    private readonly repo: IAiObsEvalRepository,
  ) {}
  async execute(q: ListEvalResultsQuery) {
    return this.repo.listEvalResults(
      q.evaluationId,
      q.organizationId,
      q.limit,
      q.offset,
    );
  }
}

@QueryHandler(GetEvalScoreDistributionQuery)
export class GetEvalScoreDistributionHandler
  implements IQueryHandler<GetEvalScoreDistributionQuery>
{
  constructor(
    @Inject(AI_OBS_EVAL_SCORES_REPOSITORY)
    private readonly scores: IAiObsEvalScoresRepository,
  ) {}
  async execute(q: GetEvalScoreDistributionQuery) {
    return this.scores.getScoreDistribution(
      q.organizationId,
      q.evaluationId,
      q.from,
      q.to,
    );
  }
}

@QueryHandler(ListAnnotationsQuery)
export class ListAnnotationsHandler
  implements IQueryHandler<ListAnnotationsQuery>
{
  constructor(
    @Inject(AI_OBS_EVAL_REPOSITORY)
    private readonly repo: IAiObsEvalRepository,
  ) {}
  async execute(q: ListAnnotationsQuery) {
    return this.repo.listAnnotations(
      q.organizationId,
      q.limit,
      q.offset,
      q.status,
    );
  }
}

export const AiObsEvalQueryHandlers = [
  ListDatasetsHandler,
  GetDatasetHandler,
  ListEvaluationsHandler,
  GetEvaluationHandler,
  ListEvalResultsHandler,
  GetEvalScoreDistributionHandler,
  ListAnnotationsHandler,
];
