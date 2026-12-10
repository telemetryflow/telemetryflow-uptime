/**
 * Ingest port — where translated gateway events are handed off. The real
 * implementation (ErrorIngestService, in the Error Tracking module) computes a
 * fingerprint, upserts the issue in PostgreSQL and appends the event to
 * ClickHouse `error_events`. The gateway depends on this interface; the module
 * binds the real service (with the stub kept as an offline fallback).
 */
export const ERROR_INGEST_PORT = "ERROR_INGEST_PORT";

/** Tenant/project context resolved from the DSN, attached to each ingest call. */
export interface IngestContext {
  tenantId: string;
  projectId: string;
  workspaceId?: string;
}

export interface IErrorIngestPort {
  ingest(events: unknown[], context?: IngestContext): Promise<{ accepted: number }>;
}
