import { Injectable, Logger } from "@nestjs/common";
import { QANClickHouseRepository } from "../../infrastructure/persistence/repositories/QANClickHouseRepository";
import { MetricsCache, getModuleCache } from "../../../shared/MetricsCache";

/**
 * Max QAN query-example rows returned per fingerprint in the detail drawer.
 * Env-tunable via `QAN_EXAMPLE_LIMIT` (default 20); clamped to [1, 200] so a
 * misconfigured value can never request an unbounded ClickHouse scan.
 */
const QAN_EXAMPLE_LIMIT = Math.min(
  Math.max(Number(process.env.QAN_EXAMPLE_LIMIT) || 20, 1),
  200,
);

export interface QANListParams {
  organizationId: string;
  instanceId?: string;
  agentId?: string;
  engine?: string;
  engines?: string[];
  schema?: string;
  schemas?: string[];
  queryKinds?: string[];
  user?: string;
  host?: string;
  queryKind?: string;
  search?: string;
  minDurationMs?: number;
  sort?: string;
  order?: "ASC" | "DESC";
  page?: number;
  pageSize?: number;
  from?: string;
  to?: string;
}

@Injectable()
export class QueryAnalyticsService {
  private readonly logger = new Logger(QueryAnalyticsService.name);
  private readonly cache = getModuleCache("db-query-analytics");

  constructor(private readonly qanRepo: QANClickHouseRepository) {}

  async listQueries(params: QANListParams) {
    const cacheKey = MetricsCache.buildKey({
      op: "list", org: params.organizationId, a: params.agentId, e: params.engine,
      es: params.engines?.join(","), s: params.schema, ss: params.schemas?.join(","),
      k: params.queryKinds?.join(","), u: params.user, search: params.search,
      sort: params.sort, ord: params.order,
      p: params.page, ps: params.pageSize, f: params.from, t: params.to,
    });
    const cached = this.cache.get<any>(cacheKey);
    if (cached) return cached;

    const result = await this.qanRepo.listQueriesUnified(params);
    this.cache.set(cacheKey, result);
    return result;
  }

  async getQueryDetail(
    organizationId: string,
    instanceId: string,
    engine: string,
    queryId: string,
    from: string,
    to: string,
    agentId?: string,
  ) {
    const cacheKey = MetricsCache.buildKey({
      op: "detail", org: organizationId, q: queryId, f: from, t: to, a: agentId, e: engine,
    });
    const cached = this.cache.get<any>(cacheKey);
    if (cached) return cached;

    const [query, examples, sparkline] = await Promise.all([
      this.qanRepo.getQueryDetailUnified(organizationId, queryId, from, to, agentId, engine),
      this.qanRepo.getQueryExamplesUnified(organizationId, queryId, from, to, QAN_EXAMPLE_LIMIT, agentId, engine),
      this.qanRepo.getLoadSparklineUnified(organizationId, queryId, from, to, 12, agentId, engine),
    ]);

    if (!query) return null;

    // Build tables list from the query's referenced_tables field.
    // The `tables` Array column in qan_metrics is not populated by the agent,
    // so fall back to deriving table names from the query text.
    const referencedTables: string[] = Array.isArray((query as any).referencedTables)
      ? (query as any).referencedTables
      : [];
    let tables = referencedTables
      .filter((t: string) => t && t.trim())
      .map((t: string) => {
        const parts = t.split(".");
        return {
          schema: parts.length > 1 ? parts[0] : (query.schema || ""),
          table: parts.length > 1 ? parts.slice(1).join(".") : t,
          accessType: "Reference",
          rowsRead: 0,
        };
      });

    // Derive tables from query text when the tables column is empty
    if (tables.length === 0) {
      const sqlText = query.queryText || query.fingerprint || "";
      tables = this.deriveTablesFromSql(sqlText, query.schema || "");
    }

    // Build explain context from I/O stats (buffer cache, temp, I/O time)
    const explain = this.buildExplainFromIoStats((query as any).ioStats, query);

    // Build time distribution from available latency data
    const avgMs = query.avgDurationMs ?? 0;
    const timeDistribution = avgMs > 0
      ? [
          { range: "< 1ms", count: avgMs < 1 ? query.calls : 0, percentage: avgMs < 1 ? 100 : 0 },
          { range: "1-10ms", count: avgMs >= 1 && avgMs < 10 ? query.calls : 0, percentage: avgMs >= 1 && avgMs < 10 ? 100 : 0 },
          { range: "10-100ms", count: avgMs >= 10 && avgMs < 100 ? query.calls : 0, percentage: avgMs >= 10 && avgMs < 100 ? 100 : 0 },
          { range: "100ms-1s", count: avgMs >= 100 && avgMs < 1000 ? query.calls : 0, percentage: avgMs >= 100 && avgMs < 1000 ? 100 : 0 },
          { range: ">= 1s", count: avgMs >= 1000 ? query.calls : 0, percentage: avgMs >= 1000 ? 100 : 0 },
        ].filter((b) => b.count > 0)
      : [];

    const result = {
      query: { ...query, loadSparkline: sparkline },
      examples,
      explain,
      tables,
      timeDistribution,
    };

    this.cache.set(cacheKey, result);
    return result;
  }

  async getFilterOptions(
    organizationId: string,
    engine?: string,
    instanceId?: string,
    agentId?: string,
    from?: string,
    to?: string,
  ) {
    const cacheKey = MetricsCache.buildKey({
      op: "filters", org: organizationId, a: agentId, f: from, t: to, e: engine,
    });
    const cached = this.cache.get<any>(cacheKey);
    if (cached) return cached;

    const result = await this.qanRepo.getFilterOptionsUnified(
      organizationId, agentId, from, to, engine,
    );
    this.cache.set(cacheKey, result);
    return result;
  }

  /**
   * Derives referenced table names from SQL text by parsing FROM/JOIN/INTO/
   * UPDATE/DELETE clauses. Used as a fallback when the `tables` column in
   * qan_metrics is not populated by the agent.
   */
  private deriveTablesFromSql(sqlText: string, defaultSchema: string) {
    if (!sqlText) return [];
    // Normalize whitespace and escape sequences
    const sql = sqlText.replace(/\\n|\\t/g, " ").replace(/\s+/g, " ");
    // Match table refs after FROM/JOIN/INTO/UPDATE/DELETE FROM keywords.
    // Handles schema.table and bare table names, with optional AS alias.
    const re = /(?:\bfrom\b|\bjoin\b|\binto\b|\bupdate\b)\s+(?:only\s+)?(?:(\w+)\.)?(\w+)/gi;
    const found = new Map<string, { schema: string; table: string }>();
    let m: RegExpExecArray | null;
    while ((m = re.exec(sql)) !== null) {
      const schema = m[1] || defaultSchema;
      const table = m[2];
      // Skip SQL keywords that aren't table names
      if (/^(select|where|values|set|distinct|subquery|lateral|unnest|generate_series|pg_stat|pg_database|pg_catalog|information_schema)$/i.test(table)) {
        continue;
      }
      const key = `${schema}.${table}`;
      if (!found.has(key)) {
        found.set(key, { schema, table });
      }
    }
    return Array.from(found.values()).map((t) => ({
      schema: t.schema,
      table: t.table,
      accessType: "Reference",
      rowsRead: 0,
    }));
  }

  /**
   * Builds explain context from the buffer/cache I/O stats stored in
   * qan_metrics.db_specific. A real EXPLAIN plan requires a live DB connection,
   * but the aggregated I/O metrics give useful execution context.
   */
  private buildExplainFromIoStats(
    ioStats: any,
    query: { avgDurationMs?: number; calls?: number; rowsExamined?: number; rowsSent?: number; maxDurationMs?: number },
  ): { plan: string; cacheHitRatio?: number; ioBreakdown?: any } | null {
    if (!ioStats) return null;
    const hit = Number(ioStats.sharedBlksHit ?? 0);
    const read = Number(ioStats.sharedBlksRead ?? 0);
    const totalBlks = hit + read;
    const cacheHitRatio = totalBlks > 0 ? Math.round((hit / totalBlks) * 10000) / 100 : undefined;

    const lines: string[] = [];
    lines.push(`Execution Context (aggregated over ${query.calls ?? 0} calls)`);
    lines.push("");
    lines.push(`Buffer Cache:`);
    lines.push(`  shared blocks hit:     ${hit.toLocaleString()}`);
    lines.push(`  shared blocks read:    ${read.toLocaleString()}`);
    if (cacheHitRatio !== undefined) {
      lines.push(`  cache hit ratio:       ${cacheHitRatio}%`);
    }
    if (Number(ioStats.sharedBlksDirtied ?? 0) > 0) {
      lines.push(`  shared blocks dirtied: ${Number(ioStats.sharedBlksDirtied).toLocaleString()}`);
    }
    if (Number(ioStats.tempBlksRead ?? 0) > 0) {
      lines.push(`  temp blocks read:      ${Number(ioStats.tempBlksRead).toLocaleString()}`);
    }
    lines.push("");
    lines.push(`I/O Time:`);
    lines.push(`  block read time:  ${Number(ioStats.blkReadTimeMs ?? 0).toFixed(2)} ms`);
    lines.push(`  block write time: ${Number(ioStats.blkWriteTimeMs ?? 0).toFixed(2)} ms`);
    lines.push("");
    lines.push(`Note: A real EXPLAIN plan requires a direct database connection.`);
    lines.push(`These stats are aggregated from pg_stat_statements snapshots.`);

    return {
      plan: lines.join("\n"),
      cacheHitRatio,
      ioBreakdown: ioStats,
    };
  }
}
