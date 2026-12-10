import { BaseSeed } from '@/database/shared/BaseSeed';

/**
 * Seeds default QAN (Query Analytics) configuration rows for every existing
 * database_instances row that does not yet have a qan_instance_configs entry.
 *
 * Default policy: QAN enabled, 60s capture interval, 30-day retention.
 * Runs after inventory/postgresql/clickhouse instance seeds, so all real
 * instances already exist by the time this seed executes.
 */
export class QanConfigDefaultSeed extends BaseSeed {
  name = 'QanConfigDefaultSeed';
  moduleName = 'monitoring-db-query-analytics';
  order = 1;
  dependencies: string[] = [];

  async run(dataSource: import('typeorm').DataSource): Promise<void> {
    const orgRow: { organization_id: string }[] = await dataSource.query(
      `SELECT organization_id FROM organizations WHERE deleted_at IS NULL AND is_active = true ORDER BY created_at LIMIT 1`,
    );
    const orgId = orgRow[0]?.organization_id;
    if (!orgId) {
      this.logSkip('No active organization found — skipping QAN config seed');
      return;
    }

    // Insert a default config row for every instance that lacks one.
    // `WHERE NOT EXISTS` keeps it idempotent across re-runs.
    const result: { inserted: string }[] = await dataSource.query(
      `
      WITH inserted AS (
        INSERT INTO qan_instance_configs (instance_id, organization_id, enabled, capture_interval_seconds, max_query_length, retention_days)
        SELECT di.id, di.organization_id, true, 60, 65536, 30
        FROM database_instances di
        WHERE di.deleted_at IS NULL
          AND di.organization_id = $1
          AND NOT EXISTS (
            SELECT 1 FROM qan_instance_configs qic
            WHERE qic.instance_id = di.id AND qic.deleted_at IS NULL
          )
        RETURNING instance_id
      )
      SELECT count(*)::text AS inserted FROM inserted
      `,
      [orgId],
    );

    const count = parseInt(result[0]?.inserted ?? '0', 10);
    if (count > 0) {
      this.logSuccess(`Enabled QAN for ${count} database instance(s)`);
    } else {
      this.logSkip('All existing instances already have QAN config');
    }
  }
}

export const DbQueryAnalyticsSeeds = [QanConfigDefaultSeed];
