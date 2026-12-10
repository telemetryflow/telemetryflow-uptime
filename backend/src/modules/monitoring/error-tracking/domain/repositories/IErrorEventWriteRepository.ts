import { NativeErrorEvent } from "../../ingest/types";

export const ERROR_EVENT_WRITE_REPOSITORY = "ERROR_EVENT_WRITE_REPOSITORY";

/**
 * A fully-resolved error event ready to insert into ClickHouse `error_events`:
 * the built event plus the tenant/project/issue context resolved by the ingest
 * service (spec §6.1). This is the write-side counterpart of ErrorEventRow.
 */
export interface ErrorEventInsertRow extends NativeErrorEvent {
  tenant_id: string;
  workspace_id: string;
  project_id: string;
  issue_id: string;
}

/**
 * ClickHouse write repository for the native ingest path (Gate 1). Append-only
 * inserts into `error_events`; grouping/issue state lives in PostgreSQL via
 * IErrorIssueRepository. Kept separate from the read repository so the query
 * side has no write surface.
 */
export interface IErrorEventWriteRepository {
  /** Insert a batch of error events (async-insert, fire-and-forget friendly). */
  insertEvents(rows: ErrorEventInsertRow[]): Promise<{ inserted: number }>;
}
