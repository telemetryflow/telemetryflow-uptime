import { Injectable, Logger } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import { ClickHouseService } from "../../../../shared/clickhouse/clickhouse.service";
import {
  buildProfileQuery,
  parseProfileRow,
  tierForUniq,
  toClickHouseTs,
  CardinalityProfileRecord,
} from "./cardinality-profile-query";

/**
 * Cardinality Wave 1 — column-cardinality profiler.
 *
 * The Explorer (overview / profiles / recommendations / column detail) all read
 * `${database}.cardinality_profiles`. Nothing populated that table before this
 * service — so the whole surface rendered empty. This writes a per-column
 * uniqueness snapshot (uniqHLL12 estimate + non-empty ratio + derived tier)
 * for every registered, active ClickHouse signal-table column, scoped per org.
 *
 * Org attribution is server-side: orgs come from PostgreSQL and each profile row
 * is written under the SAME org the telemetry is stored under (the query filters
 * `toString(organization_id) = {orgId}`), keeping it aligned with the JWT org the
 * read path uses. Best-effort + failure-isolated per org×table.
 */
@Injectable()
export class CardinalityProfilerService {
  private readonly logger = new Logger(CardinalityProfilerService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly clickhouse: ClickHouseService,
  ) {}

  /**
   * Profile every org × registered CH signal table and persist a snapshot.
   * `windowDays` bounds the scan (env CARDINALITY_PROFILE_WINDOW_DAYS, default 7).
   */
  async profileAll(
    windowDays = Number(process.env.CARDINALITY_PROFILE_WINDOW_DAYS ?? 7),
    now: Date = new Date(),
  ): Promise<{ orgs: number; tables: number; rowsWritten: number }> {
    const database = this.clickhouse.getDatabase();
    const ts = toClickHouseTs(now);

    const orgIds = await this.resolveActiveOrganizationIds();
    const tables = await this.resolveRegisteredTables();
    if (orgIds.length === 0 || tables.length === 0) {
      this.logger.warn(
        `Nothing to profile (orgs=${orgIds.length}, tables=${tables.length})`,
      );
      return { orgs: orgIds.length, tables: tables.length, rowsWritten: 0 };
    }

    const records: CardinalityProfileRecord[] = [];
    for (const orgId of orgIds) {
      for (const table of tables) {
        const columns = await this.resolveColumns(table, orgId);
        const built = buildProfileQuery(database, table, columns, windowDays);
        if (!built) continue;
        try {
          const result = await this.clickhouse.getClient().query({
            query: built.query,
            query_params: { orgId },
            format: "JSONEachRow",
          });
          const rows = (await result.json()) as Array<Record<string, unknown>>;
          if (rows.length === 0) continue;
          const profiles = parseProfileRow(rows[0], built.columns);
          for (const p of profiles) {
            // Skip columns with no observed values in the window (uniq 0) —
            // avoids a flood of empty T4 rows for never-populated columns.
            if (p.uniqEstimate <= 0) continue;
            records.push({
              organization_id: orgId,
              table_name: table,
              column_name: p.columnName,
              ts,
              uniq_estimate: p.uniqEstimate,
              // Growth is derived from history on subsequent runs; 0 on a fresh
              // snapshot (honest — not fabricated).
              growth_pct_7d: 0,
              non_null_ratio: p.nonNullRatio,
              tier: tierForUniq(p.uniqEstimate),
            });
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          this.logger.error(
            `Profiling failed for org=${orgId} table=${table}: ${message}`,
          );
        }
      }
    }

    const rowsWritten = await this.persist(database, records);
    this.logger.log(
      `Cardinality profiled ${rowsWritten} column rows ` +
        `(orgs=${orgIds.length}, tables=${tables.length}) @ ${ts}`,
    );
    return { orgs: orgIds.length, tables: tables.length, rowsWritten };
  }

  private async persist(
    database: string,
    records: CardinalityProfileRecord[],
  ): Promise<number> {
    if (records.length === 0) return 0;
    await this.clickhouse.getClient().insert({
      table: `${database}.cardinality_profiles`,
      values: records,
      format: "JSONEachRow",
    });
    return records.length;
  }

  /** Active, non-deleted organizations (server-side org scoping source). */
  private async resolveActiveOrganizationIds(): Promise<string[]> {
    const rows = (await this.dataSource.query(
      `SELECT organization_id FROM organizations WHERE deleted_at IS NULL`,
    )) as Array<{ organization_id: string }>;
    return rows.map((r) => r.organization_id);
  }

  /** Registered, active, non-planned ClickHouse signal tables (Wave-1 catalog). */
  private async resolveRegisteredTables(): Promise<string[]> {
    const rows = (await this.dataSource.query(
      `SELECT DISTINCT table_name
       FROM obs_catalog_tables
       WHERE deleted_at IS NULL
         AND is_active = true
         AND is_planned = false
         AND engine = 'clickhouse'`,
    )) as Array<{ table_name: string }>;
    return rows.map((r) => r.table_name);
  }

  /**
   * Active catalog columns for a table (platform-global rows + this org's
   * overrides), capped to keep the single-scan SELECT bounded.
   */
  private async resolveColumns(table: string, orgId: string): Promise<string[]> {
    const rows = (await this.dataSource.query(
      `SELECT DISTINCT column_name
       FROM obs_catalog_columns
       WHERE deleted_at IS NULL
         AND is_active = true
         AND table_name = $1
         AND (organization_id IS NULL OR organization_id = $2)
       LIMIT 60`,
      [table, orgId],
    )) as Array<{ column_name: string }>;
    return rows.map((r) => r.column_name);
  }
}
