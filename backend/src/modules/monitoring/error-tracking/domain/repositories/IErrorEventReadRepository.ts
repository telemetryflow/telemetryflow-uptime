export const ERROR_EVENT_READ_REPOSITORY = "ERROR_EVENT_READ_REPOSITORY";

/** Per-issue aggregate row from error_issue_stats_1h (spec §11.2). */
export interface IssueAggregate {
  issue_id: string;
  events: number;
  users: number;
  first_seen: string;
  last_seen: string;
}

/** One raw event row from error_events (spec §6.1, §11.1 events endpoints). */
export interface ErrorEventRow {
  event_id: string;
  issue_id: string;
  fingerprint: string;
  timestamp: string;
  level: string;
  exception_type: string;
  exception_message: string;
  handled: boolean;
  release: string;
  trace_id: string;
  span_id: string;
  transaction: string;
  host: string;
  [key: string]: unknown;
}

export interface IssueAggregateQuery {
  tenantId: string;
  projectIds?: string[];
  issueIds?: string[];
  from: string;
  to: string;
}

export interface IssueEventsQuery {
  tenantId: string;
  issueId: string;
  from?: string;
  to?: string;
  limit: number;
  offset: number;
}

/** Per-release aggregate row from error_events (spec §14.2 Releases page). */
export interface ReleaseAggregate {
  release: string;
  events: number;
  users: number;
  issues: number;
  error_events: number;
  first_seen: string;
  last_seen: string;
}

export interface ReleaseAggregateQuery {
  tenantId: string;
  from: string;
  to: string;
  releases?: string[];
}

/**
 * ClickHouse read repository for Error Tracking aggregates + raw events
 * (spec §6.1/§6.2/§11.2). Query-only — the ingest/write path (processor,
 * async inserts) is a later slice.
 */
export interface IErrorEventReadRepository {
  /** Issue aggregates (events/users/first/last seen) over a time range. */
  getIssueAggregates(query: IssueAggregateQuery): Promise<IssueAggregate[]>;
  /** Raw events for one issue (newest first), cursor via limit/offset. */
  listIssueEvents(query: IssueEventsQuery): Promise<ErrorEventRow[]>;
  /** A single full event by id within an issue. */
  getEvent(
    tenantId: string,
    issueId: string,
    eventId: string,
  ): Promise<ErrorEventRow | null>;
  /** Per-release event aggregates over a time range (Releases page). */
  getReleaseAggregates(query: ReleaseAggregateQuery): Promise<ReleaseAggregate[]>;
  /**
   * The issue_id of the most recent error event carrying the given trace id,
   * used to link an inbound Sentry issue to a TFO issue via trace_id
   * (spec §14.2). Returns null when no error event references the trace.
   */
  findIssueIdByTrace(tenantId: string, traceId: string): Promise<string | null>;
}
