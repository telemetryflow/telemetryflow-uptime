import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import {
  IErrorEventWriteRepository,
  ERROR_EVENT_WRITE_REPOSITORY,
  ErrorEventInsertRow,
} from "../../domain/repositories/IErrorEventWriteRepository";

/**
 * ClickHouse write repository for the native ingest path (Gate 1, spec §6.1).
 *
 * Appends rows to `error_events`. Nested `frames` are written columnar
 * (`frames.module: string[]`, …) — the MergeTree Nested-column insert form the
 * other telemetry tables use. `tags` is a Map → plain object. Fixed-width keys
 * (fingerprint char(40), trace/span FixedString) are normalized to width so a
 * malformed upstream value can't break the insert.
 *
 * RUNTIME-VERIFY (backend/CLAUDE.md): this INSERT compiles but has NOT been run
 * against a live ClickHouse this session (no cluster). Before production, insert
 * one built event and confirm it lands (`SELECT count() FROM error_events`),
 * and that `frames.*` round-trips via getEvent(). ClickHouse DateTime64 parsing
 * of the ISO `timestamp` must be confirmed on the live engine.
 */
@Injectable()
export class ErrorEventWriteRepository implements IErrorEventWriteRepository {
  private readonly logger = new Logger(ErrorEventWriteRepository.name);

  constructor(private readonly clickhouse: ClickHouseService) {}

  private fixWidth(value: string, width: number): string {
    if (!value) return "";
    return value.length > width ? value.slice(0, width) : value;
  }

  private toInsertObject(row: ErrorEventInsertRow): Record<string, unknown> {
    return {
      tenant_id: row.tenant_id,
      workspace_id: row.workspace_id,
      project_id: row.project_id,
      issue_id: row.issue_id,
      event_id: row.event_id,
      fingerprint: this.fixWidth(row.fingerprint, 40),
      fingerprint_version: row.fingerprint_version,
      timestamp: row.timestamp,
      source: row.source,
      level: row.level,
      service: row.service,
      environment: row.environment,
      release: row.release,
      commit_sha: row.commit_sha,
      exception_type: row.exception_type,
      exception_message: row.exception_message,
      handled: row.handled,
      // Nested(...) columns inserted as parallel arrays (columnar form).
      "frames.module": row.frames.map((f) => f.module),
      "frames.function": row.frames.map((f) => f.function),
      "frames.filename": row.frames.map((f) => f.filename),
      "frames.lineno": row.frames.map((f) => f.lineno),
      "frames.colno": row.frames.map((f) => f.colno),
      "frames.in_app": row.frames.map((f) => f.in_app),
      stacktrace_raw: row.stacktrace_raw,
      exception_chain: row.exception_chain,
      symbolicated: row.symbolicated,
      trace_id: this.fixWidth(row.trace_id, 32),
      span_id: this.fixWidth(row.span_id, 16),
      transaction: row.transaction,
      user_id_hash: row.user_id_hash,
      host: row.host,
      k8s_namespace: row.k8s_namespace,
      k8s_pod: row.k8s_pod,
      sdk_name: row.sdk_name,
      tags: row.tags,
      breadcrumbs: "",
    };
  }

  async insertEvents(rows: ErrorEventInsertRow[]): Promise<{ inserted: number }> {
    if (rows.length === 0) return { inserted: 0 };

    try {
      await this.clickhouse.getClient().insert({
        table: this.clickhouse.qualifyTable("error_events"),
        values: rows.map((r) => this.toInsertObject(r)),
        format: "JSONEachRow",
        clickhouse_settings: {
          async_insert: 1,
          wait_for_async_insert: 0,
        },
      });
      return { inserted: rows.length };
    } catch (error) {
      this.logger.error(
        `insertEvents failed: ${(error as Error).message}`,
        (error as Error).stack,
      );
      throw error;
    }
  }
}

export { ERROR_EVENT_WRITE_REPOSITORY };
