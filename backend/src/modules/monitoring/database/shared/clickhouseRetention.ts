/**
 * Shared DB-monitoring ClickHouse retention config.
 *
 * `CLICKHOUSE_ROLLUP_TTL_DAYS` controls the TTL (in days) applied to the
 * db-monitoring metrics raw + rollup tables. Default 7, clamped to [1, 3650].
 *
 * IMPORTANT: this is read at MIGRATION-APPLY time. Migrations run once and are
 * recorded, so changing the env afterwards does NOT re-apply — adjust a live
 * table with `ALTER TABLE <t> MODIFY TTL <col> + INTERVAL <n> DAY` (or add a new
 * migration). With S3 as the ClickHouse source-of-truth disk, capacity is no
 * longer the constraint, so 7 days is the steady-state default (not the earlier
 * disk-full 2-day stopgap).
 */
export const ROLLUP_TTL_DAYS = Math.min(
  Math.max(Number(process.env.CLICKHOUSE_ROLLUP_TTL_DAYS) || 7, 1),
  3650,
);
