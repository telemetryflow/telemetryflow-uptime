import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import {
  IErrorEventReadRepository,
  ERROR_EVENT_READ_REPOSITORY,
  IssueAggregate,
  IssueAggregateQuery,
  ErrorEventRow,
  IssueEventsQuery,
  ReleaseAggregate,
  ReleaseAggregateQuery,
} from "../../domain/repositories/IErrorEventReadRepository";

/**
 * ClickHouse read repository for Error Tracking (spec §6.1/§6.2/§11.2).
 *
 * Query-only in Phase 1: reads issue aggregates from error_issue_stats_1h and
 * raw events from error_events. The async-insert write path (Error Processor)
 * is a later slice.
 *
 * CH datetime safety (backend/CLAUDE.md): every datetime string boundary is
 * wrapped with parseDateTime64BestEffort(...) so ISO 8601 params from the
 * frontend never hit a DateTime/DateTime64 column as a raw string.
 */
@Injectable()
export class ErrorEventClickHouseRepository implements IErrorEventReadRepository {
  private readonly logger = new Logger(ErrorEventClickHouseRepository.name);

  constructor(private readonly clickhouse: ClickHouseService) {}

  private q(table: string): string {
    return this.clickhouse.qualifyTable(table);
  }

  async getIssueAggregates(
    query: IssueAggregateQuery,
  ): Promise<IssueAggregate[]> {
    const { tenantId, projectIds, issueIds, from, to } = query;

    const conditions: string[] = [
      "tenant_id = {tenant:String}",
      // hour is DateTime('UTC'); parse the ISO string param explicitly.
      "hour >= parseDateTime64BestEffort({fromTime:String}, 3)",
      "hour <= parseDateTime64BestEffort({toTime:String}, 3)",
    ];
    const params: Record<string, unknown> = {
      tenant: tenantId,
      fromTime: from,
      toTime: to,
    };

    if (projectIds && projectIds.length > 0) {
      conditions.push("project_id IN {projects:Array(UUID)}");
      params.projects = projectIds;
    }
    if (issueIds && issueIds.length > 0) {
      conditions.push("issue_id IN {issues:Array(UUID)}");
      params.issues = issueIds;
    }

    const sql = `
      SELECT
        toString(issue_id)    AS issue_id,
        countMerge(events)    AS events,
        uniqMerge(users)      AS users,
        minMerge(first_seen)  AS first_seen,
        maxMerge(last_seen)   AS last_seen
      FROM ${this.q("error_issue_stats_1h")}
      WHERE ${conditions.join(" AND ")}
      GROUP BY issue_id
      ORDER BY last_seen DESC
    `;

    try {
      const result = await this.clickhouse
        .getClient()
        .query({ query: sql, query_params: params, format: "JSONEachRow" });
      return (await result.json()) as IssueAggregate[];
    } catch (error) {
      this.logger.error(
        `getIssueAggregates failed: ${(error as Error).message}`,
        (error as Error).stack,
      );
      throw error;
    }
  }

  async listIssueEvents(query: IssueEventsQuery): Promise<ErrorEventRow[]> {
    const { tenantId, issueId, from, to, limit, offset } = query;

    const conditions: string[] = [
      "tenant_id = {tenant:String}",
      "issue_id = {issueId:UUID}",
    ];
    const params: Record<string, unknown> = {
      tenant: tenantId,
      issueId,
      qLimit: limit,
      qOffset: offset,
    };

    if (from) {
      conditions.push("timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)");
      params.fromTime = from;
    }
    if (to) {
      conditions.push("timestamp <= parseDateTime64BestEffort({toTime:String}, 3)");
      params.toTime = to;
    }

    const sql = `
      SELECT
        toString(event_id)   AS event_id,
        toString(issue_id)   AS issue_id,
        fingerprint,
        timestamp,
        level,
        exception_type,
        exception_message,
        handled,
        release,
        trace_id,
        span_id,
        transaction,
        host
      FROM ${this.q("error_events")}
      WHERE ${conditions.join(" AND ")}
      ORDER BY timestamp DESC
      LIMIT {qLimit:UInt32} OFFSET {qOffset:UInt32}
    `;

    try {
      const result = await this.clickhouse
        .getClient()
        .query({ query: sql, query_params: params, format: "JSONEachRow" });
      return (await result.json()) as ErrorEventRow[];
    } catch (error) {
      this.logger.error(
        `listIssueEvents failed: ${(error as Error).message}`,
        (error as Error).stack,
      );
      throw error;
    }
  }

  async getEvent(
    tenantId: string,
    issueId: string,
    eventId: string,
  ): Promise<ErrorEventRow | null> {
    const sql = `
      SELECT
        toString(event_id)   AS event_id,
        toString(issue_id)   AS issue_id,
        fingerprint,
        timestamp,
        level,
        exception_type,
        exception_message,
        handled,
        release,
        commit_sha,
        trace_id,
        span_id,
        transaction,
        host,
        k8s_namespace,
        k8s_pod,
        sdk_name,
        symbolicated,
        stacktrace_raw,
        exception_chain,
        breadcrumbs,
        tags,
        frames.module,
        frames.function,
        frames.filename,
        frames.lineno,
        frames.colno,
        frames.in_app
      FROM ${this.q("error_events")}
      WHERE tenant_id = {tenant:String}
        AND issue_id = {issueId:UUID}
        AND event_id = {eventId:UUID}
      LIMIT 1
    `;

    try {
      const result = await this.clickhouse.getClient().query({
        query: sql,
        query_params: { tenant: tenantId, issueId, eventId },
        format: "JSONEachRow",
      });
      const rows = (await result.json()) as ErrorEventRow[];
      return rows[0] ?? null;
    } catch (error) {
      this.logger.error(
        `getEvent failed: ${(error as Error).message}`,
        (error as Error).stack,
      );
      throw error;
    }
  }

  async getReleaseAggregates(
    query: ReleaseAggregateQuery,
  ): Promise<ReleaseAggregate[]> {
    const { tenantId, from, to, releases } = query;

    const conditions: string[] = [
      "tenant_id = {tenant:String}",
      // timestamp is DateTime64(3); parse the ISO string params explicitly.
      "timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)",
      "timestamp <= parseDateTime64BestEffort({toTime:String}, 3)",
      "release != ''",
    ];
    const params: Record<string, unknown> = {
      tenant: tenantId,
      fromTime: from,
      toTime: to,
    };
    if (releases && releases.length > 0) {
      conditions.push("release IN {releases:Array(String)}");
      params.releases = releases;
    }

    // RUNTIME-VERIFY (no live cluster this session): confirm this returns rows
    // against a populated error_events table. Uses toString() on the
    // DateTime64 min/max so JSONEachRow emits ISO strings, parseDateTime64BestEffort
    // on the ISO boundary params, and countIf for the error-rate basis.
    const sql = `
      SELECT
        release                                            AS release,
        count()                                            AS events,
        uniq(user_id_hash)                                 AS users,
        uniq(issue_id)                                     AS issues,
        countIf(level IN ('error', 'fatal'))               AS error_events,
        toString(min(timestamp))                           AS first_seen,
        toString(max(timestamp))                           AS last_seen
      FROM ${this.q("error_events")}
      WHERE ${conditions.join(" AND ")}
      GROUP BY release
      ORDER BY last_seen DESC
    `;

    try {
      const result = await this.clickhouse
        .getClient()
        .query({ query: sql, query_params: params, format: "JSONEachRow" });
      return (await result.json()) as ReleaseAggregate[];
    } catch (error) {
      this.logger.error(
        `getReleaseAggregates failed: ${(error as Error).message}`,
        (error as Error).stack,
      );
      throw error;
    }
  }

  async findIssueIdByTrace(
    tenantId: string,
    traceId: string,
  ): Promise<string | null> {
    // RUNTIME-VERIFY (no live cluster this session): trace_id is a
    // FixedString(32); the bloom-filter skip index idx_trace accelerates this.
    const sql = `
      SELECT toString(issue_id) AS issue_id
      FROM ${this.q("error_events")}
      WHERE tenant_id = {tenant:String}
        AND trace_id = {traceId:String}
      ORDER BY timestamp DESC
      LIMIT 1
    `;

    try {
      const result = await this.clickhouse.getClient().query({
        query: sql,
        query_params: { tenant: tenantId, traceId },
        format: "JSONEachRow",
      });
      const rows = (await result.json()) as { issue_id: string }[];
      return rows[0]?.issue_id ?? null;
    } catch (error) {
      this.logger.error(
        `findIssueIdByTrace failed: ${(error as Error).message}`,
        (error as Error).stack,
      );
      throw error;
    }
  }
}

export { ERROR_EVENT_READ_REPOSITORY };
