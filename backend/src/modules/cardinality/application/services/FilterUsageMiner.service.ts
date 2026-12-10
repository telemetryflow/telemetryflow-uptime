import { Injectable, Logger } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ClickHouseService } from '../../../../shared/clickhouse/clickhouse.service';
import {
  buildFilterUsageParams,
  buildFilterUsageQuery,
  mapRowsToRecords,
  previousHourWindow,
  FilterUsageRawRow,
  FilterUsageRecord,
} from './filter-usage-query';

/**
 * Cardinality Wave 2 — Filter-usage miner service.
 *
 * Mines ClickHouse `system.query_log` for per-column WHERE-clause usage on the
 * registered signal tables and writes aggregated COLUMN STATISTICS ONLY into
 * `${database}.filter_usage_stats`. See `filter-usage-query.ts` for the
 * Audy-gated privacy derivation (no SQL text / bind values / user ids stored).
 *
 * Org attribution is server-side: orgs are resolved from PostgreSQL and each
 * query is tied to an org via the org filter it already carried — never a
 * client-supplied value.
 */
@Injectable()
export class FilterUsageMinerService {
  private readonly logger = new Logger(FilterUsageMinerService.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    private readonly clickhouse: ClickHouseService,
  ) {}

  /**
   * Mine the previous fully-elapsed hour and persist column-usage stats.
   * Idempotent per interval: if rows already exist for the interval bucket the
   * run is skipped (filter_usage_stats is a plain MergeTree — avoid dup rows).
   */
  async minePreviousHour(now: Date = new Date()): Promise<{
    interval: string;
    orgs: number;
    tables: number;
    rowsWritten: number;
    skipped: boolean;
  }> {
    const database = this.clickhouse.getDatabase();
    const { from, to, intervalStart } = previousHourWindow(now);

    if (await this.intervalAlreadyMined(database, intervalStart)) {
      this.logger.debug(`Interval ${intervalStart} already mined — skipping`);
      return { interval: intervalStart, orgs: 0, tables: 0, rowsWritten: 0, skipped: true };
    }

    const [orgIds, tables] = await Promise.all([
      this.resolveActiveOrganizationIds(),
      this.resolveRegisteredTables(),
    ]);

    if (orgIds.length === 0 || tables.length === 0) {
      this.logger.warn(
        `Nothing to mine (orgs=${orgIds.length}, tables=${tables.length}) for ${intervalStart}`,
      );
      return {
        interval: intervalStart,
        orgs: orgIds.length,
        tables: tables.length,
        rowsWritten: 0,
        skipped: false,
      };
    }

    const query = buildFilterUsageQuery();
    const records: FilterUsageRecord[] = [];

    for (const orgId of orgIds) {
      for (const table of tables) {
        try {
          const params = buildFilterUsageParams(database, table, orgId, from, to);
          const result = await this.clickhouse.getClient().query({
            query,
            query_params: { ...params } as Record<string, unknown>,
            format: 'JSONEachRow',
          });
          const rows = (await result.json()) as FilterUsageRawRow[];
          if (rows.length > 0) {
            records.push(...mapRowsToRecords(rows, orgId, table, intervalStart));
          }
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          this.logger.error(`Mining failed for org=${orgId} table=${table}: ${message}`);
        }
      }
    }

    const rowsWritten = await this.persist(database, records);
    this.logger.log(
      `Filter-usage mined ${rowsWritten} column rows for ${intervalStart} ` +
        `(orgs=${orgIds.length}, tables=${tables.length})`,
    );

    return {
      interval: intervalStart,
      orgs: orgIds.length,
      tables: tables.length,
      rowsWritten,
      skipped: false,
    };
  }

  /** True when `filter_usage_stats` already holds rows for this interval. */
  private async intervalAlreadyMined(database: string, intervalStart: string): Promise<boolean> {
    const result = await this.clickhouse.getClient().query({
      query: `
        SELECT count() AS c
        FROM ${database}.filter_usage_stats
        WHERE interval_start = parseDateTime64BestEffort({intervalStart:String}, 3)
      `,
      query_params: { intervalStart },
      format: 'JSONEachRow',
    });
    const rows = (await result.json()) as Array<{ c: string }>;
    return rows.length > 0 && Number.parseInt(rows[0].c, 10) > 0;
  }

  /** Insert the aggregated column-usage records (column stats only). */
  private async persist(database: string, records: FilterUsageRecord[]): Promise<number> {
    if (records.length === 0) {
      return 0;
    }
    await this.clickhouse.getClient().insert({
      table: `${database}.filter_usage_stats`,
      values: records,
      format: 'JSONEachRow',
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

  /**
   * Registered, active, non-planned ClickHouse signal tables from the Wave-1
   * catalog. Planned tables (rum_*, llm_*) are excluded — they do not exist in
   * ClickHouse yet, so `has(tables, ...)` would never match anyway.
   */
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
}
