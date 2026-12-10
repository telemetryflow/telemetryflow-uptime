/**
 * Shared RAW telemetry retention config (metrics / logs / traces / QAN).
 *
 * `TELEMETRY_RETENTION_DAYS` controls the TTL (in days) applied to the RAW
 * ClickHouse telemetry tables at CREATE time. Per-environment:
 *   demo = 3, staging = 7, prod = 14 (set in telemetryflow-deployment values).
 * Default 30 (prod-like). Clamped to [1, 3650].
 *
 * Rollup/aggregate tiers (…_1m/_1h/_1d) keep their OWN longer lifecycle and are
 * NOT governed by this value — downsampled data can be retained far longer than
 * raw. This knob is the one that drives raw storage footprint on the gp3 hot disk.
 *
 * IMPORTANT: read at MIGRATION-APPLY time. Migrations run once and are recorded,
 * so changing the env afterwards does NOT re-apply to an existing table — adjust a
 * live table with:
 *   ALTER TABLE ${database}.<raw_table> MODIFY TTL <ts_col> + INTERVAL <n> DAY
 * (see telemetryflow-deployment scripts/apply-clickhouse-retention.sh).
 */
export const RAW_RETENTION_DAYS = Math.min(
  Math.max(Number(process.env.TELEMETRY_RETENTION_DAYS) || 30, 1),
  3650,
);

/**
 * Whether RAW telemetry parts are TIERED (archived) to the ClickHouse `s3` volume
 * after the hot window, instead of being deleted.
 *
 * `true`  → `TTL <ts> + INTERVAL N DAY TO VOLUME 's3'` — parts older than the hot
 *            window move to S3 and are KEPT (archive). Hot N days stay on local gp3.
 * `false` → `TTL <ts> + INTERVAL N DAY` — parts older than the window are DELETED
 *            (the historical default).
 *
 * ⚠️  MUST only be `true` when the ClickHouse storage policy actually defines an
 * `s3` volume (deployment values `clickhouse.config.s3.enabled: true`). If the
 * policy has no `s3` volume, `CREATE TABLE … TO VOLUME 's3'` FAILS at migration
 * time. Per-environment: demo = true; staging/prod = false (plain DELETE) until
 * their S3 bucket is provisioned.
 */
export const RAW_RETENTION_TIER_TO_S3 =
  String(process.env.CLICKHOUSE_S3_TIER_ENABLED).toLowerCase() === "true";

/**
 * Total RAW lifetime in days (from ingest) before parts are PERMANENTLY DELETED
 * from the S3 archive. Only meaningful when {@link RAW_RETENTION_TIER_TO_S3} is on:
 * data lives {@link RAW_RETENTION_DAYS} days hot on local, then in S3 until this
 * horizon, then is dropped. Per environment: demo = 15, staging = 30, prod = 90.
 *
 * `undefined` (unset, non-numeric, or ≤ the hot window) means NO hard delete — the
 * S3 archive is kept indefinitely. Clamped to [RAW_RETENTION_DAYS+1, 3650].
 */
export const ARCHIVE_RETENTION_DAYS: number | undefined = (() => {
  const raw = Number(process.env.TELEMETRY_ARCHIVE_RETENTION_DAYS);
  if (!Number.isFinite(raw) || raw <= RAW_RETENTION_DAYS) return undefined;
  return Math.min(Math.floor(raw), 3650);
})();

/**
 * Build the RAW-table TTL expression for the given timestamp column, honouring
 * {@link RAW_RETENTION_DAYS}, {@link RAW_RETENTION_TIER_TO_S3}, and
 * {@link ARCHIVE_RETENTION_DAYS}.
 *
 * - tiering OFF → `<ts> + INTERVAL hot DAY`                               (delete at hot window)
 * - tiering ON  → `<ts> + INTERVAL hot DAY TO VOLUME 's3'`               (archive, kept)
 * - tiering ON + archive horizon →
 *     `<ts> + INTERVAL hot DAY TO VOLUME 's3', <ts> + INTERVAL total DAY DELETE`
 *                                                        (archive, then hard-delete)
 *
 * @param tsColumn DateTime/DateTime64 column the TTL is based on
 *                 (e.g. `"timestamp"`, `"period_start"`).
 * @returns the TTL clause body (without the leading `TTL` keyword).
 */
export function rawRetentionTtlExpression(tsColumn: string): string {
  const ts = `toDateTime(${tsColumn})`;
  const hot = `${ts} + INTERVAL ${RAW_RETENTION_DAYS} DAY`;
  if (!RAW_RETENTION_TIER_TO_S3) return hot;
  const move = `${hot} TO VOLUME 's3'`;
  return ARCHIVE_RETENTION_DAYS
    ? `${move}, ${ts} + INTERVAL ${ARCHIVE_RETENTION_DAYS} DAY DELETE`
    : move;
}
