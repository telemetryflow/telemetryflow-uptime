/**
 * AI Observability — LLM Metrics Dashboard CQRS queries.
 *
 * `organizationId` on every query is the resolved JWT-context org — never a
 * client-supplied value.
 */

export class GetAiObsTimeseriesQuery {
  constructor(
    readonly organizationId: string,
    readonly from: Date,
    readonly to: Date,
    readonly intervalSec: number,
    /** Optional registered-agent slug to scope the series to one AI agent. */
    readonly agentSlug?: string,
  ) {}
}

export class GetAiObsModelBreakdownQuery {
  constructor(
    readonly organizationId: string,
    readonly from: Date,
    readonly to: Date,
    readonly limit: number,
  ) {}
}

export class GetAiObsTokenDetailsQuery {
  constructor(
    readonly organizationId: string,
    readonly from: Date,
    readonly to: Date,
  ) {}
}

export class GetAiObsAnnotationScoresQuery {
  constructor(
    readonly organizationId: string,
    readonly from: Date,
    readonly to: Date,
  ) {}
}

export class GetAiObsAttributeCardinalityQuery {
  constructor(
    readonly organizationId: string,
    readonly from: Date,
    readonly to: Date,
  ) {}
}

export class GetAiObsAnomaliesQuery {
  constructor(
    readonly organizationId: string,
    readonly from: Date,
    readonly to: Date,
  ) {}
}
