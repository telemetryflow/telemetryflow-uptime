import { Logger } from "@nestjs/common";
import { ClickHouseClient } from "@clickhouse/client";
import { ClickHouseSeed } from "../../../../../../../database/shared/interfaces";

const logger = new Logger("MariaDBMetricsSeeds");

const DEFAULT_ORG_ID = "a0000000-0000-0000-0000-000000000001";
const MARIADB_INSTANCE_ID = "b0000000-0000-0000-0000-000000000001";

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
  const labels: Record<string, string> = { ...extraLabels, flavor: "mariadb" };
  const labelsStr = JSON.stringify(labels);
  return timestamps.map((ts, i) => ({
    timestamp: ts,
    metric_name: metricName,
    value_float: valueFn(i),
    labels: labelsStr,
    instance_id: MARIADB_INSTANCE_ID,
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

export class SeedMariaDBQueryCacheMetrics implements ClickHouseSeed {
  name = "mariadb-query-cache-metrics";
  order = 1;
  moduleName = "monitoring-db-mysql";
  dependencies: string[] = [];

  async run(client: ClickHouseClient, database: string): Promise<void> {
    const timestamps = generateTimestamps(24, 5);
    const rows: MetricRow[] = [];

    rows.push(
      ...makeRows(timestamps, "db.mysql.qcache.hit_ratio", () =>
        jitter(0.72, 0.05),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.qcache.fragmentation", () =>
        jitter(0.15, 0.03),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.qcache.memory_utilization", () =>
        jitter(0.65, 0.04),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.qcache.queries_in_cache", () =>
        Math.round(jitter(450, 0.1)),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.qcache.free_memory_bytes", () =>
        jitter(33554432, 0.08),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.qcache.lowmem_prunes", () =>
        Math.round(jitter(12, 0.3)),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.qcache.inserts", () =>
        Math.round(jitter(150, 0.2)),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.qcache.hits", () =>
        Math.round(jitter(800, 0.15)),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.qcache.not_cached", () =>
        Math.round(jitter(50, 0.25)),
      ),
    );

    await insertBatch(client, database, rows);
    logger.log(`Seeded ${rows.length} query cache metric rows`);
  }
}

export class SeedMariaDBAriaMetrics implements ClickHouseSeed {
  name = "mariadb-aria-metrics";
  order = 2;
  moduleName = "monitoring-db-mysql";
  dependencies: string[] = [];

  async run(client: ClickHouseClient, database: string): Promise<void> {
    const timestamps = generateTimestamps(24, 5);
    const rows: MetricRow[] = [];

    rows.push(
      ...makeRows(timestamps, "db.mysql.aria.pagecache.hit_ratio", () =>
        jitter(0.98, 0.01),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.aria.pagecache.blocks_used", () =>
        Math.round(jitter(1200, 0.05)),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.aria.pagecache.blocks_unused", () =>
        Math.round(jitter(3800, 0.05)),
      ),
    );
    rows.push(
      ...makeRows(
        timestamps,
        "db.mysql.aria.pagecache.blocks_not_flushed",
        () => Math.round(jitter(15, 0.2)),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.aria.pagecache.reads", () =>
        Math.round(jitter(5000, 0.1)),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.aria.pagecache.writes", () =>
        Math.round(jitter(3000, 0.1)),
      ),
    );

    await insertBatch(client, database, rows);
    logger.log(`Seeded ${rows.length} Aria engine metric rows`);
  }
}

export class SeedMariaDBThreadPoolMetrics implements ClickHouseSeed {
  name = "mariadb-thread-pool-metrics";
  order = 3;
  moduleName = "monitoring-db-mysql";
  dependencies: string[] = [];

  async run(client: ClickHouseClient, database: string): Promise<void> {
    const timestamps = generateTimestamps(24, 5);
    const rows: MetricRow[] = [];

    rows.push(
      ...makeRows(timestamps, "db.mysql.threadpool.threads", () =>
        Math.round(jitter(20, 0.05)),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.threadpool.active_threads", () =>
        Math.round(jitter(8, 0.15)),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.threadpool.idle_threads", () =>
        Math.round(jitter(12, 0.15)),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.threadpool.utilization", () =>
        jitter(0.4, 0.1),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.threadpool.overflows", () =>
        Math.round(jitter(0, 0.1)),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.threadpool.waits", () =>
        Math.round(jitter(5, 0.3)),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.threadpool.queues", () =>
        Math.round(jitter(2, 0.4)),
      ),
    );

    await insertBatch(client, database, rows);
    logger.log(`Seeded ${rows.length} thread pool metric rows`);
  }
}

export class SeedMariaDBColumnStoreMetrics implements ClickHouseSeed {
  name = "mariadb-columnstore-metrics";
  order = 4;
  moduleName = "monitoring-db-mysql";
  dependencies: string[] = [];

  async run(client: ClickHouseClient, database: string): Promise<void> {
    const timestamps = generateTimestamps(24, 5);
    const rows: MetricRow[] = [];

    rows.push(
      ...makeRows(timestamps, "db.mysql.columnstore.extent.total", () =>
        Math.round(jitter(5000, 0.02)),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.columnstore.extent.used", () =>
        Math.round(jitter(3200, 0.03)),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.columnstore.pm.cache.hit_ratio", () =>
        jitter(0.94, 0.02),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.columnstore.pm.cache.blocks_used", () =>
        Math.round(jitter(800, 0.05)),
      ),
    );
    rows.push(
      ...makeRows(
        timestamps,
        "db.mysql.columnstore.pm.cache.blocks_total",
        () => Math.round(jitter(1024, 0.01)),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.columnstore.batch_insert.rows", () =>
        Math.round(jitter(25000, 0.15)),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.columnstore.batch_insert.blocks", () =>
        Math.round(jitter(150, 0.1)),
      ),
    );

    await insertBatch(client, database, rows);
    logger.log(`Seeded ${rows.length} ColumnStore metric rows`);
  }
}

export class SeedMariaDBSpiderMetrics implements ClickHouseSeed {
  name = "mariadb-spider-metrics";
  order = 5;
  moduleName = "monitoring-db-mysql";
  dependencies: string[] = [];

  async run(client: ClickHouseClient, database: string): Promise<void> {
    const timestamps = generateTimestamps(24, 5);
    const rows: MetricRow[] = [];

    rows.push(
      ...makeRows(timestamps, "db.mysql.spider.conn_pool.used", () =>
        Math.round(jitter(8, 0.15)),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.spider.conn_pool.total", () =>
        Math.round(jitter(20, 0.02)),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.spider.link_errors", () =>
        jitter(0.2, 0.5),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.spider.link_threads_running", () =>
        Math.round(jitter(3, 0.2)),
      ),
    );
    rows.push(
      ...makeRows(timestamps, "db.mysql.spider.direct_errors", () =>
        jitter(0.1, 0.5),
      ),
    );

    await insertBatch(client, database, rows);
    logger.log(`Seeded ${rows.length} Spider metric rows`);
  }
}

export class SeedMariaDBReplicationMetrics implements ClickHouseSeed {
  name = "mariadb-replication-metrics";
  order = 6;
  moduleName = "monitoring-db-mysql";
  dependencies: string[] = [];

  async run(client: ClickHouseClient, database: string): Promise<void> {
    const timestamps = generateTimestamps(24, 5);
    const rows: MetricRow[] = [];

    const channel1 = { channel: "analytics-primary" };
    rows.push(
      ...makeRows(
        timestamps,
        "db.mysql.replication.io_running",
        () => 1,
        channel1,
      ),
    );
    rows.push(
      ...makeRows(
        timestamps,
        "db.mysql.replication.sql_running",
        () => 1,
        channel1,
      ),
    );
    rows.push(
      ...makeRows(
        timestamps,
        "db.mysql.replication.lag_seconds",
        () => jitter(2, 0.3),
        channel1,
      ),
    );
    rows.push(
      ...makeRows(
        timestamps,
        "db.mysql.replication.retried_transactions",
        () => Math.round(jitter(0, 0.1)),
        channel1,
      ),
    );

    const channel2 = { channel: "analytics-secondary" };
    rows.push(
      ...makeRows(
        timestamps,
        "db.mysql.replication.io_running",
        () => 1,
        channel2,
      ),
    );
    rows.push(
      ...makeRows(
        timestamps,
        "db.mysql.replication.sql_running",
        () => 1,
        channel2,
      ),
    );
    rows.push(
      ...makeRows(
        timestamps,
        "db.mysql.replication.lag_seconds",
        () => jitter(5, 0.4),
        channel2,
      ),
    );
    rows.push(
      ...makeRows(
        timestamps,
        "db.mysql.replication.retried_transactions",
        () => Math.round(jitter(2, 0.5)),
        channel2,
      ),
    );

    await insertBatch(client, database, rows);
    logger.log(`Seeded ${rows.length} replication metric rows`);
  }
}

export class SeedMariaDBUserStatsMetrics implements ClickHouseSeed {
  name = "mariadb-user-stats-metrics";
  order = 7;
  moduleName = "monitoring-db-mysql";
  dependencies: string[] = [];

  async run(client: ClickHouseClient, database: string): Promise<void> {
    const timestamps = generateTimestamps(24, 5);
    const rows: MetricRow[] = [];

    const users = [
      {
        user: "app_user",
        cpuBase: 120.5,
        rowsReadBase: 450000,
        rowsWrittenBase: 12000,
      },
      {
        user: "readonly_user",
        cpuBase: 45.2,
        rowsReadBase: 890000,
        rowsWrittenBase: 0,
      },
      {
        user: "admin",
        cpuBase: 8.1,
        rowsReadBase: 15000,
        rowsWrittenBase: 2500,
      },
      {
        user: "etl_service",
        cpuBase: 230.8,
        rowsReadBase: 1200000,
        rowsWrittenBase: 350000,
      },
      {
        user: "monitoring",
        cpuBase: 2.3,
        rowsReadBase: 8000,
        rowsWrittenBase: 100,
      },
    ];

    for (const u of users) {
      const userLabels = { user: u.user };
      rows.push(
        ...makeRows(
          timestamps,
          "db.mysql.userstats.cpu_time",
          () => jitter(u.cpuBase, 0.1),
          userLabels,
        ),
      );
      rows.push(
        ...makeRows(
          timestamps,
          "db.mysql.userstats.rows_read",
          () => Math.round(jitter(u.rowsReadBase, 0.08)),
          userLabels,
        ),
      );
      rows.push(
        ...makeRows(
          timestamps,
          "db.mysql.userstats.rows_written",
          () => Math.round(jitter(u.rowsWrittenBase, 0.1)),
          userLabels,
        ),
      );
      rows.push(
        ...makeRows(
          timestamps,
          "db.mysql.userstats.total_connections",
          () => Math.round(jitter(50, 0.15)),
          userLabels,
        ),
      );
      rows.push(
        ...makeRows(
          timestamps,
          "db.mysql.userstats.concurrent_connections",
          () => Math.round(jitter(3, 0.2)),
          userLabels,
        ),
      );
      rows.push(
        ...makeRows(
          timestamps,
          "db.mysql.userstats.busy_time",
          () => jitter(95.5, 0.1),
          userLabels,
        ),
      );
      rows.push(
        ...makeRows(
          timestamps,
          "db.mysql.userstats.select_commands",
          () => Math.round(jitter(u.rowsReadBase * 0.8, 0.1)),
          userLabels,
        ),
      );
      rows.push(
        ...makeRows(
          timestamps,
          "db.mysql.userstats.update_commands",
          () => Math.round(jitter(u.rowsWrittenBase * 0.6, 0.1)),
          userLabels,
        ),
      );
    }

    await insertBatch(client, database, rows);
    logger.log(`Seeded ${rows.length} user stats metric rows`);
  }
}

export const MariaDBMetricsSeeds = [
  SeedMariaDBQueryCacheMetrics,
  SeedMariaDBAriaMetrics,
  SeedMariaDBThreadPoolMetrics,
  SeedMariaDBColumnStoreMetrics,
  SeedMariaDBSpiderMetrics,
  SeedMariaDBReplicationMetrics,
  SeedMariaDBUserStatsMetrics,
];
