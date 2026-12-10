import { Logger } from "@nestjs/common";
import { ClickHouseClient } from "@clickhouse/client";
import { ClickHouseSeed } from "../../../../../../../database/shared/interfaces";

const logger = new Logger("PerconaMetricsSeeds");

const DEFAULT_ORG_ID = "a0000000-0000-0000-0000-000000000001";
const PERCONA_INSTANCE_ID = "c0000000-0000-0000-0000-000000000001";

interface MetricRow {
  timestamp: string;
  metric_name: string;
  value_float: number;
  labels: string;
  instance_id: string;
  organization_id: string;
}

function generateTimestamps(hours: number, intervalMinutes: number): string[] {
  const points: string[] = [];
  const now = new Date();
  const start = new Date(now.getTime() - hours * 60 * 60 * 1000);
  for (
    let t = start.getTime();
    t <= now.getTime();
    t += intervalMinutes * 60 * 1000
  ) {
    points.push(new Date(t).toISOString().replace("T", " ").replace("Z", ""));
  }
  return points;
}

function jitter(base: number, pct: number): number {
  return base * (1 + (Math.random() - 0.5) * 2 * pct);
}

function makeRows(
  timestamps: string[],
  metricName: string,
  valueFn: (i: number) => number,
  extraLabels: Record<string, string> = {},
): MetricRow[] {
  const labels: Record<string, string> = { ...extraLabels, flavor: "percona" };
  const labelsStr = JSON.stringify(labels);
  return timestamps.map((ts, i) => ({
    timestamp: ts,
    metric_name: metricName,
    value_float: valueFn(i),
    labels: labelsStr,
    instance_id: PERCONA_INSTANCE_ID,
    organization_id: DEFAULT_ORG_ID,
  }));
}

async function insertBatch(
  client: ClickHouseClient,
  database: string,
  rows: MetricRow[],
): Promise<void> {
  const batchSize = 500;
  for (let i = 0; i < rows.length; i += batchSize) {
    const batch = rows.slice(i, i + batchSize);
    await client.insert({
      table: `${database}.db_mysql_metrics`,
      values: batch,
      format: "JSONEachRow",
    });
  }
}

// ── QRT (Query Response Time) ───────────────────────────────────────────────────

export class SeedPerconaQRTMetrics implements ClickHouseSeed {
  name = "percona-qrt-metrics";
  order = 1;
  moduleName = "monitoring-db-mysql";
  dependencies: string[] = [];

  async run(client: ClickHouseClient, database: string): Promise<void> {
    const timestamps = generateTimestamps(24, 5);
    const rows: MetricRow[] = [];

    // Percentiles
    rows.push(
      ...makeRows(timestamps, "db.mysql.query_response_time.p50", () =>
        jitter(0.15, 0.1),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.query_response_time.p95", () =>
        jitter(2.5, 0.15),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.query_response_time.p99", () =>
        jitter(15, 0.2),
      ),
    );
    rows.push(
      ...makeRows(
        timestamps,
        "db.mysql.query_response_time.pct_below_1ms",
        () => jitter(0.65, 0.05),
      ),
    );
    rows.push(
      ...makeRows(
        timestamps,
        "db.mysql.query_response_time.pct_above_100ms",
        () => jitter(0.03, 0.3),
      ),
    );

    // Bucket counts (8 buckets)
    const buckets = [
      "0-1ms",
      "1-10ms",
      "10-100ms",
      "100ms-1s",
      "1s-10s",
      "10s+",
    ];
    const bucketBaseCounts = [45000, 12000, 3000, 800, 120, 15];
    buckets.forEach((bucket, idx) => {
      rows.push(
        ...makeRows(
          timestamps,
          "db.mysql.query_response_time.bucket_count",
          () => Math.round(jitter(bucketBaseCounts[idx], 0.1)),
          { bucket },
        ),
      );
      rows.push(
        ...makeRows(
          timestamps,
          "db.mysql.query_response_time.bucket_total",
          () => jitter(bucketBaseCounts[idx] * (idx + 1) * 0.5, 0.15),
          { bucket },
        ),
      );
    });

    await insertBatch(client, database, rows);
    logger.log(`Seeded ${rows.length} QRT metric rows`);
  }
}

// ── PXC Cluster ──────────────────────────────────────────────────────────────────

export class SeedPerconaPXCMetrics implements ClickHouseSeed {
  name = "percona-pxc-metrics";
  order = 2;
  moduleName = "monitoring-db-mysql";
  dependencies: string[] = [];

  async run(client: ClickHouseClient, database: string): Promise<void> {
    const timestamps = generateTimestamps(24, 5);
    const rows: MetricRow[] = [];

    rows.push(
      ...makeRows(timestamps, "db.mysql.pxc.cluster_health", () =>
        jitter(1, 0),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.pxc.flow_control_impact", () =>
        jitter(0.02, 0.5),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.pxc.certification_efficiency", () =>
        jitter(0.999, 0.001),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.pxc.write_throughput", () =>
        jitter(15234567, 0.1),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.pxc.replication_throughput", () =>
        jitter(12876543, 0.1),
      ),
    );

    await insertBatch(client, database, rows);
    logger.log(`Seeded ${rows.length} PXC metric rows`);
  }
}

// ── Thread Pool ──────────────────────────────────────────────────────────────────

export class SeedPerconaThreadPoolMetrics implements ClickHouseSeed {
  name = "percona-threadpool-metrics";
  order = 3;
  moduleName = "monitoring-db-mysql";
  dependencies: string[] = [];

  async run(client: ClickHouseClient, database: string): Promise<void> {
    const timestamps = generateTimestamps(24, 5);
    const rows: MetricRow[] = [];

    rows.push(
      ...makeRows(timestamps, "db.mysql.threadpool.threads", () =>
        jitter(32, 0),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.threadpool.active_threads", () =>
        Math.round(jitter(18, 0.15)),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.threadpool.idle_threads", () =>
        Math.round(jitter(14, 0.15)),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.threadpool.overflows", () =>
        jitter(0.5, 0.3),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.threadpool.waits", () =>
        Math.round(jitter(340, 0.1)),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.threadpool.queues", () =>
        Math.round(jitter(5, 0.2)),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.threadpool.high_prio_threads", () =>
        Math.round(jitter(8, 0.1)),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.threadpool.high_prio_overflows", () =>
        jitter(0.1, 0.5),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.threadpool.utilization", () =>
        jitter(0.56, 0.1),
      ),
    );

    await insertBatch(client, database, rows);
    logger.log(`Seeded ${rows.length} thread pool metric rows`);
  }
}

// ── XtraBackup ───────────────────────────────────────────────────────────────────

export class SeedPerconaXtraBackupMetrics implements ClickHouseSeed {
  name = "percona-xtrabackup-metrics";
  order = 4;
  moduleName = "monitoring-db-mysql";
  dependencies: string[] = [];

  async run(client: ClickHouseClient, database: string): Promise<void> {
    const timestamps = generateTimestamps(24, 5);
    const rows: MetricRow[] = [];

    rows.push(
      ...makeRows(timestamps, "db.mysql.xtrabackup.changed_pages", () =>
        Math.round(jitter(45000, 0.1)),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.xtrabackup.changed_pages_rate", () =>
        Math.round(jitter(120, 0.2)),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.xtrabackup.oldest_lsn", () =>
        jitter(56789012345, 0.01),
      ),
    );

    await insertBatch(client, database, rows);
    logger.log(`Seeded ${rows.length} XtraBackup metric rows`);
  }
}

// ── Audit Plugin ─────────────────────────────────────────────────────────────────

export class SeedPerconaAuditMetrics implements ClickHouseSeed {
  name = "percona-audit-metrics";
  order = 5;
  moduleName = "monitoring-db-mysql";
  dependencies: string[] = [];

  async run(client: ClickHouseClient, database: string): Promise<void> {
    const timestamps = generateTimestamps(24, 5);
    const rows: MetricRow[] = [];

    rows.push(
      ...makeRows(timestamps, "db.mysql.audit.events_rate", () =>
        Math.round(jitter(45, 0.15)),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.audit.events_filtered_rate", () =>
        Math.round(jitter(12, 0.2)),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.audit.events_lost", () => jitter(0, 0)),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.audit.events_written_rate", () =>
        Math.round(jitter(33, 0.15)),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.audit.log_size", () =>
        jitter(536870912, 0.05),
      ),
    );

    await insertBatch(client, database, rows);
    logger.log(`Seeded ${rows.length} audit metric rows`);
  }
}

// ── User Stats ───────────────────────────────────────────────────────────────────

export class SeedPerconaUserStatsMetrics implements ClickHouseSeed {
  name = "percona-userstats-metrics";
  order = 6;
  moduleName = "monitoring-db-mysql";
  dependencies: string[] = [];

  async run(client: ClickHouseClient, database: string): Promise<void> {
    const timestamps = generateTimestamps(24, 5);
    const rows: MetricRow[] = [];
    const users = [
      {
        user: "app_user",
        connBase: 234,
        cpuBase: 45,
        rowsReadBase: 230000,
        rowsWrittenBase: 3400,
      },
      {
        user: "admin_user",
        connBase: 35,
        cpuBase: 12,
        rowsReadBase: 35000,
        rowsWrittenBase: 2300,
      },
      {
        user: "readonly_user",
        connBase: 125,
        cpuBase: 28,
        rowsReadBase: 120000,
        rowsWrittenBase: 0,
      },
      {
        user: "batch_processor",
        connBase: 5,
        cpuBase: 89,
        rowsReadBase: 890000,
        rowsWrittenBase: 45000,
      },
      {
        user: "replication_user",
        connBase: 12,
        cpuBase: 8,
        rowsReadBase: 15000,
        rowsWrittenBase: 12000,
      },
    ];

    for (const u of users) {
      rows.push(
        ...makeRows(
          timestamps,
          "db.mysql.userstats.connections",
          () => Math.round(jitter(u.connBase, 0.1)),
          { user: u.user },
        ),
      );
      rows.push(
        ...makeRows(
          timestamps,
          "db.mysql.userstats.cpu_time",
          () => jitter(u.cpuBase, 0.15),
          { user: u.user },
        ),
      );
      rows.push(
        ...makeRows(
          timestamps,
          "db.mysql.userstats.rows_read",
          () => Math.round(jitter(u.rowsReadBase, 0.1)),
          { user: u.user },
        ),
      );
      rows.push(
        ...makeRows(
          timestamps,
          "db.mysql.userstats.rows_written",
          () => Math.round(jitter(u.rowsWrittenBase, 0.15)),
          { user: u.user },
        ),
      );
      rows.push(
        ...makeRows(
          timestamps,
          "db.mysql.userstats.select_commands",
          () => Math.round(jitter(u.rowsReadBase * 0.8, 0.1)),
          { user: u.user },
        ),
      );
      rows.push(
        ...makeRows(
          timestamps,
          "db.mysql.userstats.update_commands",
          () => Math.round(jitter(u.rowsWrittenBase * 0.6, 0.15)),
          { user: u.user },
        ),
      );
    }

    await insertBatch(client, database, rows);
    logger.log(`Seeded ${rows.length} user stats metric rows`);
  }
}

export const PerconaMetricsSeeds = [
  SeedPerconaQRTMetrics,
  SeedPerconaPXCMetrics,
  SeedPerconaThreadPoolMetrics,
  SeedPerconaXtraBackupMetrics,
  SeedPerconaAuditMetrics,
  SeedPerconaUserStatsMetrics,
];
