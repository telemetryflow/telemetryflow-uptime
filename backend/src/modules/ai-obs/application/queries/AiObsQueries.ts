/**
 * AI Observability — read-side CQRS queries (Wave 3).
 *
 * `organizationId` on every query is the resolved JWT-context org — never a
 * client-supplied value.
 */

export class GetAiObsOverviewQuery {
  constructor(
    readonly organizationId: string,
    readonly from: Date,
    readonly to: Date,
  ) {}
}

export class ListLlmTracesQuery {
  constructor(
    readonly organizationId: string,
    readonly from: Date,
    readonly to: Date,
    readonly limit: number,
    readonly offset: number,
    readonly search?: string,
    readonly status?: string,
    readonly model?: string,
  ) {}
}

export class GetLlmTraceByIdQuery {
  constructor(
    readonly organizationId: string,
    readonly traceId: string,
    readonly from: Date,
    readonly to: Date,
  ) {}
}

export class GetLlmTraceSpansQuery {
  constructor(
    readonly organizationId: string,
    readonly traceId: string,
    readonly from: Date,
    readonly to: Date,
  ) {}
}
