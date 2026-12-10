/**
 * AI Observability — Evals & Datasets read-side CQRS queries (Wave 5).
 *
 * `organizationId` on every query is the resolved JWT-context org.
 */

export class ListDatasetsQuery {
  constructor(
    readonly organizationId: string,
    readonly limit: number,
    readonly offset: number,
    readonly search?: string,
  ) {}
}

export class GetDatasetQuery {
  constructor(
    readonly organizationId: string,
    readonly datasetId: string,
    readonly exampleLimit: number,
    readonly exampleOffset: number,
  ) {}
}

export class ListEvaluationsQuery {
  constructor(
    readonly organizationId: string,
    readonly limit: number,
    readonly offset: number,
    readonly search?: string,
  ) {}
}

export class GetEvaluationQuery {
  constructor(
    readonly organizationId: string,
    readonly evaluationId: string,
  ) {}
}

export class ListEvalResultsQuery {
  constructor(
    readonly organizationId: string,
    readonly evaluationId: string,
    readonly limit: number,
    readonly offset: number,
  ) {}
}

export class GetEvalScoreDistributionQuery {
  constructor(
    readonly organizationId: string,
    readonly evaluationId: string,
    readonly from: Date,
    readonly to: Date,
  ) {}
}

export class ListAnnotationsQuery {
  constructor(
    readonly organizationId: string,
    readonly limit: number,
    readonly offset: number,
    readonly status?: string,
  ) {}
}
