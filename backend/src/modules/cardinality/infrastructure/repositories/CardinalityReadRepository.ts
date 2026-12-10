/**
 * Cardinality — read repository (Wave 3).
 *
 * Combines the PostgreSQL catalog (`obs_catalog_tables` → collector capability;
 * `obs_catalog_columns` → tier/status) with the ClickHouse time-series stores
 * (`cardinality_profiles`, `filter_usage_stats`) into camelCased read models for
 * the Cardinality Explorer.
 *
 * ClickHouse discipline (backend/CLAUDE.md):
 *   - Fully `${database}.`-prefixed table refs (getDatabase(), no hardcoded name).
 *   - Datetime bounds wrapped `parseDateTime64BestEffort({p:String}, 3)`.
 *   - ALL filter values bound via `query_params` (no string interpolation).
 *   - Every time-series query org-scoped from the resolved JWT context.
 *   - `toUnixTimestamp64Milli(ts)` is valid — `ts`/`interval_start` are real
 *     DateTime64(3) columns (NOT `toStartOfInterval(...)` DateTime expressions).
 *
 * Cross-DB joins are impossible in one query, so the catalog map is fetched from
 * PostgreSQL and merged with the ClickHouse rows in application code. Signal
 * tables are bounded (few dozen) with a bounded number of columns each, so the
 * merge/filter/paginate is done in memory.
 */
import { Injectable, Logger, Inject } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { TELEMETRYFLOW_HARD_LIMIT } from "@/shared/constants/telemetry-limits";
import {
  recommendTier,
  sortRecommendations,
} from "../../application/services/cardinality-recommendation";
import { estimateCost } from "../../application/services/cardinality-cost";
import {
  evaluateHysteresis,
  type ProfileStability,
} from "../../application/services/cardinality-hysteresis";
import {
  CARDINALITY_CHANGE_REPOSITORY,
  type ICardinalityChangeRepository,
} from "../../domain/repositories/ICardinalityChangeRepository";
import type {
  ICardinalityReadRepository,
  CardinalityOverview,
  CardinalityProfileRow,
  CardinalityListFilter,
  FilterUsageRow,
  CardinalityRecommendation,
  CardinalityColumnDetail,
  CardinalityDecisionStatus,
  CardinalityTier,
  CatalogTableMeta,
  ProfileSample,
  UsageSample,
} from "../../domain/repositories/ICardinalityReadRepository";

type Row = Record<string, unknown>;

const VALID_TIERS: ReadonlySet<string> = new Set(["T1", "T2", "T3", "T4", "T5"]);

/** ClickHouse DateTime64(3)-compatible UTC string from a Date. */
function toChTs(d: Date): string {
  return d.toISOString().replace("T", " ").replace("Z", "");
}

/** Coerce an arbitrary tier string to a valid tier, defaulting to payload T4. */
function asTier(value: unknown): CardinalityTier {
  const s = String(value ?? "").toUpperCase();
  return (VALID_TIERS.has(s) ? s : "T4") as CardinalityTier;
}

interface ColumnCatalogMeta {
  tier: CardinalityTier;
  status: string;
  lastTierChange: string | null;
}

@Injectable()
export class CardinalityReadRepository implements ICardinalityReadRepository {
  private readonly logger = new Logger(CardinalityReadRepository.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly clickhouse: ClickHouseService,
    @Inject(CARDINALITY_CHANGE_REPOSITORY)
    private readonly changeRepo: ICardinalityChangeRepository,
  ) {}

  private get client() {
    return this.clickhouse.getClient();
  }

  private get db(): string {
    return this.clickhouse.getDatabase();
  }

  // ---------------------------------------------------------------------------
  // PostgreSQL catalog
  // ---------------------------------------------------------------------------

  /** table_name → catalog metadata (platform-global rows + org overrides). */
  private async getTableMetaMap(
    organizationId: string,
  ): Promise<Map<string, CatalogTableMeta>> {
    const rows = (await this.dataSource.query(
      `SELECT table_name, signal_type, collector_capability, module,
              is_materialized_view, is_planned, organization_id
       FROM obs_catalog_tables
       WHERE deleted_at IS NULL AND is_active = true
         AND (organization_id IS NULL OR organization_id = $1)`,
      [organizationId],
    )) as Array<Row>;

    const map = new Map<string, CatalogTableMeta>();
    for (const r of rows) {
      const name = String(r.table_name ?? "");
      // Org-specific row wins over the platform-global default.
      const existing = map.get(name);
      const isOrgRow = r.organization_id != null;
      if (existing && !isOrgRow) continue;
      map.set(name, {
        tableName: name,
        signalType: String(r.signal_type ?? ""),
        collectorCapability: String(r.collector_capability ?? ""),
        module: String(r.module ?? ""),
        isMaterializedView: r.is_materialized_view === true,
        isPlanned: r.is_planned === true,
      });
    }
    return map;
  }

  /** `${table}\u0000${column}` → tier/status (platform-global rows + org overrides). */
  private async getColumnMetaMap(
    organizationId: string,
  ): Promise<Map<string, ColumnCatalogMeta>> {
    const rows = (await this.dataSource.query(
      `SELECT table_name, column_name, tier, status, last_tier_change, organization_id
       FROM obs_catalog_columns
       WHERE deleted_at IS NULL AND is_active = true
         AND (organization_id IS NULL OR organization_id = $1)`,
      [organizationId],
    )) as Array<Row>;

    const map = new Map<string, ColumnCatalogMeta>();
    for (const r of rows) {
      const key = `${String(r.table_name ?? "")}\u0000${String(r.column_name ?? "")}`;
      const isOrgRow = r.organization_id != null;
      if (map.has(key) && !isOrgRow) continue;
      map.set(key, {
        tier: asTier(r.tier),
        status: String(r.status ?? "candidate"),
        lastTierChange:
          r.last_tier_change instanceof Date
            ? r.last_tier_change.toISOString()
            : r.last_tier_change
              ? String(r.last_tier_change)
              : null,
      });
    }
    return map;
  }

  // ---------------------------------------------------------------------------
  // ClickHouse latest snapshots
  // ---------------------------------------------------------------------------

  /** Latest profile per (table,column) in the window (org-scoped). */
  private async getLatestProfiles(
    organizationId: string,
    from: Date,
    to: Date,
  ): Promise<Row[]> {
    const query = `
      SELECT
        table_name,
        column_name,
        argMax(uniq_estimate, ts)   AS uniq_estimate,
        argMax(growth_pct_7d, ts)   AS growth_pct_7d,
        argMax(non_null_ratio, ts)  AS non_null_ratio,
        argMax(tier, ts)            AS tier,
        toString(max(ts))           AS last_ts
      FROM ${this.db}.cardinality_profiles
      WHERE organization_id = {orgId:String}
        AND ts >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND ts <= parseDateTime64BestEffort({toTime:String}, 3)
      GROUP BY table_name, column_name
    `;
    const result = await this.client.query({
      query,
      query_params: {
        orgId: organizationId,
        fromTime: toChTs(from),
        toTime: toChTs(to),
      },
      format: "JSONEachRow",
    });
    return result.json<Row>();
  }

  /** Latest usage per (table,column) in the window (org-scoped). */
  private async getLatestUsage(
    organizationId: string,
    from: Date,
    to: Date,
  ): Promise<Row[]> {
    const query = `
      SELECT
        table_name,
        column_name,
        argMax(filter_query_count, interval_start)  AS filter_query_count,
        argMax(avg_selectivity_est, interval_start) AS avg_selectivity_est,
        argMax(p95_scan_rows, interval_start)       AS p95_scan_rows,
        toString(max(interval_start))               AS last_interval
      FROM ${this.db}.filter_usage_stats
      WHERE organization_id = {orgId:String}
        AND interval_start >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND interval_start <= parseDateTime64BestEffort({toTime:String}, 3)
      GROUP BY table_name, column_name
    `;
    const result = await this.client.query({
      query,
      query_params: {
        orgId: organizationId,
        fromTime: toChTs(from),
        toTime: toChTs(to),
      },
      format: "JSONEachRow",
    });
    return result.json<Row>();
  }

  /**
   * Per-column profile stability over the window (sample count + mean/stddev of
   * uniq_estimate) — feeds the Wave-4 hysteresis gate. One cheap CH aggregate.
   */
  private async getStabilityMap(
    organizationId: string,
    from: Date,
    to: Date,
  ): Promise<Map<string, ProfileStability>> {
    const query = `
      SELECT
        table_name,
        column_name,
        count()               AS sample_count,
        avg(uniq_estimate)    AS avg_uniq,
        stddevPop(uniq_estimate) AS stddev_uniq
      FROM ${this.db}.cardinality_profiles
      WHERE organization_id = {orgId:String}
        AND ts >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND ts <= parseDateTime64BestEffort({toTime:String}, 3)
      GROUP BY table_name, column_name
    `;
    const result = await this.client.query({
      query,
      query_params: {
        orgId: organizationId,
        fromTime: toChTs(from),
        toTime: toChTs(to),
      },
      format: "JSONEachRow",
    });
    const rows = await result.json<Row>();
    const map = new Map<string, ProfileStability>();
    for (const r of rows) {
      const key = `${String(r.table_name ?? "")}\u0000${String(r.column_name ?? "")}`;
      map.set(key, {
        sampleCount: Number(r.sample_count ?? 0),
        avgUniq: Number(r.avg_uniq ?? 0),
        stddevUniq: Number(r.stddev_uniq ?? 0),
      });
    }
    return map;
  }

  /** Enrich a raw recommendation with cost estimate, hysteresis, and decision. */
  private enrichRecommendation(
    rec: CardinalityRecommendation,
    stability: ProfileStability | null,
    lastTierChange: string | null,
    decision: { id: string; status: CardinalityDecisionStatus } | undefined,
    avgSelectivityEst: number,
  ): CardinalityRecommendation {
    const costEstimate = estimateCost({
      currentTier: rec.currentTier,
      recommendedTier: rec.recommendedTier,
      uniqEstimate: rec.uniqEstimate,
      avgSelectivityEst,
    });
    const hysteresis = evaluateHysteresis({
      recommendedTier: rec.recommendedTier,
      stability,
      lastTierChange,
    });
    return {
      ...rec,
      costEstimate,
      sustained: hysteresis.sustained,
      hysteresisReason: hysteresis.reason,
      decisionStatus: decision?.status ?? "none",
      decisionId: decision?.id ?? null,
    };
  }

  // ---------------------------------------------------------------------------
  // Combine
  // ---------------------------------------------------------------------------

  /** Merge latest profiles + usage + catalog into camelCased profile rows. */
  private async buildCombinedRows(
    organizationId: string,
    from: Date,
    to: Date,
  ): Promise<CardinalityProfileRow[]> {
    const [profiles, usage, tableMeta, columnMeta] = await Promise.all([
      this.getLatestProfiles(organizationId, from, to),
      this.getLatestUsage(organizationId, from, to),
      this.getTableMetaMap(organizationId),
      this.getColumnMetaMap(organizationId),
    ]);

    const usageByKey = new Map<string, Row>();
    for (const u of usage) {
      usageByKey.set(
        `${String(u.table_name ?? "")}\u0000${String(u.column_name ?? "")}`,
        u,
      );
    }

    return profiles.map((p) => {
      const table = String(p.table_name ?? "");
      const column = String(p.column_name ?? "");
      const key = `${table}\u0000${column}`;
      const meta = tableMeta.get(table);
      const colMeta = columnMeta.get(key);
      const u = usageByKey.get(key);
      return {
        tableName: table,
        columnName: column,
        signalType: meta?.signalType ?? "",
        collectorCapability: meta?.collectorCapability ?? "unknown",
        module: meta?.module ?? "",
        tier: colMeta?.tier ?? asTier(p.tier),
        status: colMeta?.status ?? "candidate",
        uniqEstimate: Number(p.uniq_estimate ?? 0),
        growthPct7d: Number(p.growth_pct_7d ?? 0),
        nonNullRatio: Number(p.non_null_ratio ?? 0),
        filterQueryCount: Number(u?.filter_query_count ?? 0),
        avgSelectivityEst: Number(u?.avg_selectivity_est ?? 0),
        p95ScanRows: Number(u?.p95_scan_rows ?? 0),
        lastProfiledAt: String(p.last_ts ?? ""),
      };
    });
  }

  private matchesFilter(
    row: CardinalityProfileRow,
    filter: {
      search?: string;
      capability?: string;
      signal?: string;
      tier?: string;
      table?: string;
    },
  ): boolean {
    if (filter.capability && row.collectorCapability !== filter.capability) {
      return false;
    }
    if (filter.signal && row.signalType !== filter.signal) return false;
    if (filter.tier && row.tier !== filter.tier) return false;
    if (filter.table && row.tableName !== filter.table) return false;
    if (filter.search) {
      const needle = filter.search.toLowerCase();
      const hay = `${row.tableName} ${row.columnName}`.toLowerCase();
      if (!hay.includes(needle)) return false;
    }
    return true;
  }

  // ---------------------------------------------------------------------------
  // Public API
  // ---------------------------------------------------------------------------

  async getOverview(
    organizationId: string,
    from: Date,
    to: Date,
  ): Promise<CardinalityOverview> {
    const rows = await this.buildCombinedRows(organizationId, from, to);

    const tables = new Set<string>();
    const capabilities = new Set<string>();
    const tierCounts: Record<CardinalityTier, number> = {
      T1: 0,
      T2: 0,
      T3: 0,
      T4: 0,
      T5: 0,
    };
    let topGrowerColumn = "";
    let topGrowerTable = "";
    let topGrowerGrowthPct = 0;

    for (const r of rows) {
      tables.add(r.tableName);
      if (r.collectorCapability) capabilities.add(r.collectorCapability);
      tierCounts[r.tier] += 1;
      if (r.growthPct7d > topGrowerGrowthPct) {
        topGrowerGrowthPct = r.growthPct7d;
        topGrowerColumn = r.columnName;
        topGrowerTable = r.tableName;
      }
    }

    return {
      trackedColumns: rows.length,
      tablesTracked: tables.size,
      capabilitiesTracked: capabilities.size,
      t1Count: tierCounts.T1,
      t2Count: tierCounts.T2,
      t3Count: tierCounts.T3,
      t4Count: tierCounts.T4,
      t5Count: tierCounts.T5,
      topGrowerColumn,
      topGrowerTable,
      topGrowerGrowthPct,
    };
  }

  async listProfiles(
    filter: CardinalityListFilter,
  ): Promise<{ items: CardinalityProfileRow[]; total: number }> {
    const from = filter.from ?? new Date(Date.now() - 7 * 24 * 3_600_000);
    const to = filter.to ?? new Date();
    const rows = await this.buildCombinedRows(filter.organizationId, from, to);
    const filtered = rows
      .filter((r) => this.matchesFilter(r, filter))
      .sort((a, b) => b.uniqEstimate - a.uniqEstimate);

    const offset = Math.max(filter.offset || 0, 0);
    const limit = Math.min(filter.limit || 50, TELEMETRYFLOW_HARD_LIMIT);
    return {
      items: filtered.slice(offset, offset + limit),
      total: filtered.length,
    };
  }

  async listUsage(
    filter: CardinalityListFilter,
  ): Promise<{ items: FilterUsageRow[]; total: number }> {
    const from = filter.from ?? new Date(Date.now() - 7 * 24 * 3_600_000);
    const to = filter.to ?? new Date();
    const [usage, tableMeta] = await Promise.all([
      this.getLatestUsage(filter.organizationId, from, to),
      this.getTableMetaMap(filter.organizationId),
    ]);

    const rows: FilterUsageRow[] = usage.map((u) => {
      const table = String(u.table_name ?? "");
      const meta = tableMeta.get(table);
      return {
        tableName: table,
        columnName: String(u.column_name ?? ""),
        signalType: meta?.signalType ?? "",
        collectorCapability: meta?.collectorCapability ?? "unknown",
        filterQueryCount: Number(u.filter_query_count ?? 0),
        avgSelectivityEst: Number(u.avg_selectivity_est ?? 0),
        p95ScanRows: Number(u.p95_scan_rows ?? 0),
        intervalStart: String(u.last_interval ?? ""),
      };
    });

    const filtered = rows
      .filter((r) => {
        if (filter.capability && r.collectorCapability !== filter.capability) {
          return false;
        }
        if (filter.signal && r.signalType !== filter.signal) return false;
        if (filter.table && r.tableName !== filter.table) return false;
        if (filter.search) {
          const needle = filter.search.toLowerCase();
          const hay = `${r.tableName} ${r.columnName}`.toLowerCase();
          if (!hay.includes(needle)) return false;
        }
        return true;
      })
      .sort((a, b) => b.filterQueryCount - a.filterQueryCount);

    const offset = Math.max(filter.offset || 0, 0);
    const limit = Math.min(filter.limit || 50, TELEMETRYFLOW_HARD_LIMIT);
    return {
      items: filtered.slice(offset, offset + limit),
      total: filtered.length,
    };
  }

  async listRecommendations(
    organizationId: string,
    from: Date,
    to: Date,
    capability?: string,
  ): Promise<CardinalityRecommendation[]> {
    const [rows, stabilityMap, columnMeta, decisionMap] = await Promise.all([
      this.buildCombinedRows(organizationId, from, to),
      this.getStabilityMap(organizationId, from, to),
      this.getColumnMetaMap(organizationId),
      this.changeRepo.getLatestDecisionMap(organizationId),
    ]);

    const recs: CardinalityRecommendation[] = [];
    for (const r of rows) {
      if (capability && r.collectorCapability !== capability) continue;
      const rec = recommendTier({
        tableName: r.tableName,
        columnName: r.columnName,
        collectorCapability: r.collectorCapability,
        currentTier: r.tier,
        uniqEstimate: r.uniqEstimate,
        growthPct7d: r.growthPct7d,
        filterQueryCount: r.filterQueryCount,
        avgSelectivityEst: r.avgSelectivityEst,
      });
      if (!rec) continue;
      const key = `${r.tableName}\u0000${r.columnName}`;
      recs.push(
        this.enrichRecommendation(
          rec,
          stabilityMap.get(key) ?? null,
          columnMeta.get(key)?.lastTierChange ?? null,
          decisionMap.get(key),
          r.avgSelectivityEst,
        ),
      );
    }
    return sortRecommendations(recs);
  }

  async getRecommendationForColumn(
    organizationId: string,
    tableName: string,
    columnName: string,
    from: Date,
    to: Date,
  ): Promise<CardinalityRecommendation | null> {
    const [rows, stabilityMap, columnMeta, decisionMap] = await Promise.all([
      this.buildCombinedRows(organizationId, from, to),
      this.getStabilityMap(organizationId, from, to),
      this.getColumnMetaMap(organizationId),
      this.changeRepo.getLatestDecisionMap(organizationId),
    ]);
    const row = rows.find(
      (r) => r.tableName === tableName && r.columnName === columnName,
    );
    if (!row) return null;
    const rec = recommendTier({
      tableName: row.tableName,
      columnName: row.columnName,
      collectorCapability: row.collectorCapability,
      currentTier: row.tier,
      uniqEstimate: row.uniqEstimate,
      growthPct7d: row.growthPct7d,
      filterQueryCount: row.filterQueryCount,
      avgSelectivityEst: row.avgSelectivityEst,
    });
    if (!rec) return null;
    const key = `${tableName}\u0000${columnName}`;
    return this.enrichRecommendation(
      rec,
      stabilityMap.get(key) ?? null,
      columnMeta.get(key)?.lastTierChange ?? null,
      decisionMap.get(key),
      row.avgSelectivityEst,
    );
  }

  async getColumnDetail(
    organizationId: string,
    tableName: string,
    columnName: string,
    from: Date,
    to: Date,
  ): Promise<CardinalityColumnDetail | null> {
    const [tableMeta, columnMeta, profileHistory, usageHistory, stabilityMap, decisionMap] =
      await Promise.all([
        this.getTableMetaMap(organizationId),
        this.getColumnMetaMap(organizationId),
        this.getProfileHistory(organizationId, tableName, columnName, from, to),
        this.getUsageHistory(organizationId, tableName, columnName, from, to),
        this.getStabilityMap(organizationId, from, to),
        this.changeRepo.getLatestDecisionMap(organizationId),
      ]);

    const meta = tableMeta.get(tableName);
    const key = `${tableName}\u0000${columnName}`;
    const colMeta = columnMeta.get(key);

    // Nothing known about this column at all → 404 at the controller.
    if (!meta && !colMeta && profileHistory.length === 0) {
      return null;
    }

    const last = profileHistory[profileHistory.length - 1];
    const lastUsage = usageHistory[usageHistory.length - 1];
    const tier = colMeta?.tier ?? asTier(last?.tier);
    const status = colMeta?.status ?? "candidate";

    const latest: CardinalityProfileRow | null = last
      ? {
          tableName,
          columnName,
          signalType: meta?.signalType ?? "",
          collectorCapability: meta?.collectorCapability ?? "unknown",
          module: meta?.module ?? "",
          tier,
          status,
          uniqEstimate: last.uniqEstimate,
          growthPct7d: last.growthPct7d,
          nonNullRatio: last.nonNullRatio,
          filterQueryCount: lastUsage?.filterQueryCount ?? 0,
          avgSelectivityEst: lastUsage?.avgSelectivityEst ?? 0,
          p95ScanRows: lastUsage?.p95ScanRows ?? 0,
          lastProfiledAt: last.ts,
        }
      : null;

    const rawRec = latest
      ? recommendTier({
          tableName,
          columnName,
          collectorCapability: latest.collectorCapability,
          currentTier: tier,
          uniqEstimate: latest.uniqEstimate,
          growthPct7d: latest.growthPct7d,
          filterQueryCount: latest.filterQueryCount,
          avgSelectivityEst: latest.avgSelectivityEst,
        })
      : null;
    const recommendation =
      rawRec && latest
        ? this.enrichRecommendation(
            rawRec,
            stabilityMap.get(key) ?? null,
            colMeta?.lastTierChange ?? null,
            decisionMap.get(key),
            latest.avgSelectivityEst,
          )
        : null;

    return {
      tableName,
      columnName,
      signalType: meta?.signalType ?? "",
      collectorCapability: meta?.collectorCapability ?? "unknown",
      module: meta?.module ?? "",
      tier,
      status,
      latest,
      recommendation,
      profileHistory,
      usageHistory,
    };
  }

  private async getProfileHistory(
    organizationId: string,
    tableName: string,
    columnName: string,
    from: Date,
    to: Date,
  ): Promise<ProfileSample[]> {
    const query = `
      SELECT
        toString(ts)                AS ts_str,
        toUnixTimestamp64Milli(ts)  AS ts_ms,
        uniq_estimate,
        growth_pct_7d,
        non_null_ratio,
        tier
      FROM ${this.db}.cardinality_profiles
      WHERE organization_id = {orgId:String}
        AND table_name = {tableName:String}
        AND column_name = {columnName:String}
        AND ts >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND ts <= parseDateTime64BestEffort({toTime:String}, 3)
      ORDER BY ts ASC
      LIMIT {qLimit:UInt32}
    `;
    const result = await this.client.query({
      query,
      query_params: {
        orgId: organizationId,
        tableName,
        columnName,
        fromTime: toChTs(from),
        toTime: toChTs(to),
        qLimit: TELEMETRYFLOW_HARD_LIMIT,
      },
      format: "JSONEachRow",
    });
    const rows = await result.json<Row>();
    return rows.map((r) => ({
      ts: String(r.ts_str ?? ""),
      tsMs: Number(r.ts_ms ?? 0),
      uniqEstimate: Number(r.uniq_estimate ?? 0),
      growthPct7d: Number(r.growth_pct_7d ?? 0),
      nonNullRatio: Number(r.non_null_ratio ?? 0),
      tier: String(r.tier ?? "T4"),
    }));
  }

  private async getUsageHistory(
    organizationId: string,
    tableName: string,
    columnName: string,
    from: Date,
    to: Date,
  ): Promise<UsageSample[]> {
    const query = `
      SELECT
        toString(interval_start)                AS interval_str,
        toUnixTimestamp64Milli(interval_start)  AS interval_start_ms,
        filter_query_count,
        avg_selectivity_est,
        p95_scan_rows
      FROM ${this.db}.filter_usage_stats
      WHERE organization_id = {orgId:String}
        AND table_name = {tableName:String}
        AND column_name = {columnName:String}
        AND interval_start >= parseDateTime64BestEffort({fromTime:String}, 3)
        AND interval_start <= parseDateTime64BestEffort({toTime:String}, 3)
      ORDER BY interval_start ASC
      LIMIT {qLimit:UInt32}
    `;
    const result = await this.client.query({
      query,
      query_params: {
        orgId: organizationId,
        tableName,
        columnName,
        fromTime: toChTs(from),
        toTime: toChTs(to),
        qLimit: TELEMETRYFLOW_HARD_LIMIT,
      },
      format: "JSONEachRow",
    });
    const rows = await result.json<Row>();
    return rows.map((r) => ({
      intervalStart: String(r.interval_str ?? ""),
      intervalStartMs: Number(r.interval_start_ms ?? 0),
      filterQueryCount: Number(r.filter_query_count ?? 0),
      avgSelectivityEst: Number(r.avg_selectivity_est ?? 0),
      p95ScanRows: Number(r.p95_scan_rows ?? 0),
    }));
  }
}
