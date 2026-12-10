import { Injectable, Logger } from '@nestjs/common';
import { ClickHouseService } from '@/shared/clickhouse/clickhouse.service';
import type { RumNormalizedRows } from './RumBeaconNormalizer.service';

/**
 * RumIngestWriter — writes normalized rum_* rows to ClickHouse.
 *
 * Discipline (backend/CLAUDE.md): every table is `${database}.`-qualified via
 * ClickHouseService.getDatabase(); rows are inserted with JSONEachRow (values are
 * bound objects, never string-concatenated SQL). DateTime64(3) columns receive
 * 'YYYY-MM-DD HH:MM:SS.mmm' strings produced by the normalizer. Each table is
 * inserted independently and failure-isolated so one bad batch cannot lose the rest.
 */
@Injectable()
export class RumIngestWriter {
  private readonly logger = new Logger(RumIngestWriter.name);

  constructor(private readonly clickhouse: ClickHouseService) {}

  async write(rows: RumNormalizedRows): Promise<void> {
    await Promise.all([
      this.insert('rum_sessions', rows.sessions),
      this.insert('rum_views', rows.views),
      this.insert('rum_errors', rows.errors),
      this.insert('rum_resources', rows.resources),
    ]);
  }

  private async insert(table: string, values: unknown[]): Promise<void> {
    if (!values || values.length === 0) return;
    try {
      await this.clickhouse.getClient().insert({
        table: `${this.clickhouse.getDatabase()}.${table}`,
        values,
        format: 'JSONEachRow',
      });
    } catch (error) {
      this.logger.error(
        `Failed to insert ${values.length} rows into ${table}: ${(error as Error).message}`,
        (error as Error).stack,
      );
    }
  }
}
