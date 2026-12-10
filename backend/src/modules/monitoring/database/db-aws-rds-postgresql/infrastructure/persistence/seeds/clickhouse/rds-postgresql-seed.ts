/**
 * RDS PostgreSQL ClickHouse Seed
 *
 * Seeds realistic CloudWatch metrics, query data, events, PI data,
 * and replication lag for 3 RDS PostgreSQL instances.
 *
 * Data generated:
 *   - 24h of CloudWatch metrics (60s intervals) for all 3 instances
 *   - 50 query entries from pg_stat_statements
 *   - 20 RDS events
 *   - PI data with PostgreSQL wait event breakdown
 *   - Replication lag metrics for the primary instance
 */

import { Logger } from "@nestjs/common";
import { ClickHouseClient } from "@clickhouse/client";
import type { ClickHouseSeed } from "@/database/shared/interfaces";
import { INSTANCE_IDS } from "../postgres/rds-postgresql-seed";

const DEFAULT_ORG_ID = "a0000000-0000-0000-0000-000000000001";

// Instance identifiers matching PG seed
const INSTANCES = [
  {
    id: INSTANCE_IDS.primary,
    identifier: "prod-pg-primary-01",
    class: "db.r6g.xlarge",
    isPrimary: true,
    allocatedStorageGB: 500,
    maxConnections: 400,
  },
  {
    id: INSTANCE_IDS.readReplica,
    identifier: "prod-pg-replica-01",
    class: "db.r6g.large",
    isPrimary: false,
    allocatedStorageGB: 500,
    maxConnections: 200,
  },
  {
    id: INSTANCE_IDS.small,
    identifier: "dev-pg-small-01",
    class: "db.t3.medium",
    isPrimary: true,
    allocatedStorageGB: 100,
    maxConnections: 100,
  },
];

// CloudWatch metric definitions with realistic value ranges
const METRIC_DEFINITIONS: Array<{
  name: string;
  unit: string;
  min: number;
  max: number;
  variance: number;
}> = [
  { name: "CPUUtilization", unit: "Percent", min: 15, max: 85, variance: 20 },
  { name: "DatabaseConnections", unit: "Count", min: 10, max: 350, variance: 50 },
  { name: "FreeableMemory", unit: "Bytes", min: 1e9, max: 8e9, variance: 2e9 },
  { name: "FreeStorageSpace", unit: "Bytes", min: 50e9, max: 450e9, variance: 30e9 },
  { name: "ReadIOPS", unit: "Count/Second", min: 50, max: 2000, variance: 500 },
  { name: "WriteIOPS", unit: "Count/Second", min: 20, max: 1000, variance: 300 },
  { name: "ReadLatency", unit: "Seconds", min: 0.001, max: 0.05, variance: 0.01 },
  { name: "WriteLatency", unit: "Seconds", min: 0.002, max: 0.08, variance: 0.02 },
  { name: "ReadThroughput", unit: "Bytes/Second", min: 1e6, max: 50e6, variance: 10e6 },
  { name: "WriteThroughput", unit: "Bytes/Second", min: 0.5e6, max: 20e6, variance: 5e6 },
  { name: "NetworkReceiveThroughput", unit: "Bytes/Second", min: 1e6, max: 100e6, variance: 20e6 },
  { name: "NetworkTransmitThroughput", unit: "Bytes/Second", min: 1e6, max: 80e6, variance: 15e6 },
  { name: "DiskQueueDepth", unit: "None", min: 0.5, max: 8, variance: 3 },
  { name: "SwapUsage", unit: "Bytes", min: 0, max: 100e6, variance: 30e6 },
  { name: "BurstBalance", unit: "Percent", min: 60, max: 100, variance: 15 },
  { name: "MaximumUsedTransactionIDs", unit: "Count", min: 5e8, max: 8e8, variance: 1e8 },
  { name: "TransactionLogsDiskUsage", unit: "Bytes", min: 100e6, max: 2e9, variance: 500e6 },
  { name: "ActiveTransactions", unit: "Count", min: 5, max: 50, variance: 15 },
  { name: "CommitLatency", unit: "Seconds", min: 0.005, max: 0.05, variance: 0.01 },
  { name: "LoginFailures", unit: "Count", min: 0, max: 3, variance: 1 },
];

// PostgreSQL wait event types for PI data
const PG_WAIT_EVENTS = [
  { type: "CPU", event: "CPU", percentage: 35 },
  { type: "IO", event: "DataFileRead", percentage: 25 },
  { type: "IO", event: "DataFileWrite", percentage: 10 },
  { type: "IO", event: "WALWrite", percentage: 8 },
  { type: "Lock", event: "relation", percentage: 5 },
  { type: "LWLock", event: "WALWrite", percentage: 7 },
  { type: "BufferPin", event: "BufferPin", percentage: 3 },
  { type: "Activity", event: "BgWriterMain", percentage: 4 },
  { type: "Client", event: "ClientRead", percentage: 2 },
  { type: "Extension", event: "Extension", percentage: 1 },
];

// Realistic PostgreSQL queries for pg_stat_statements seed
const PG_QUERIES: Array<{
  text: string;
  avgLatencyMs: number;
  execPerHour: number;
  database: string;
  user: string;
}> = [
  { text: "SELECT * FROM users WHERE id = $1", avgLatencyMs: 0.8, execPerHour: 15000, database: "app_db", user: "api_service" },
  { text: "SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20", avgLatencyMs: 3.2, execPerHour: 8000, database: "app_db", user: "api_service" },
  { text: "INSERT INTO orders (user_id, total, status) VALUES ($1, $2, $3) RETURNING id", avgLatencyMs: 1.5, execPerHour: 5000, database: "app_db", user: "api_service" },
  { text: "UPDATE users SET last_login = NOW() WHERE id = $1", avgLatencyMs: 0.6, execPerHour: 12000, database: "app_db", user: "api_service" },
  { text: "SELECT COUNT(*) FROM orders WHERE created_at >= NOW() - INTERVAL '1 day'", avgLatencyMs: 12.5, execPerHour: 500, database: "app_db", user: "analytics" },
  { text: "SELECT u.*, COUNT(o.id) AS order_count FROM users u LEFT JOIN orders o ON u.id = o.user_id GROUP BY u.id ORDER BY order_count DESC LIMIT 50", avgLatencyMs: 45.0, execPerHour: 200, database: "app_db", user: "admin" },
  { text: "SELECT date_trunc('hour', created_at) AS hour, COUNT(*), SUM(total) FROM orders WHERE created_at >= NOW() - INTERVAL '7 days' GROUP BY hour ORDER BY hour", avgLatencyMs: 120.0, execPerHour: 100, database: "app_db", user: "analytics" },
  { text: "SELECT * FROM products WHERE category_id = $1 AND stock > 0 ORDER BY name LIMIT 50", avgLatencyMs: 2.1, execPerHour: 6000, database: "app_db", user: "catalog_service" },
  { text: "INSERT INTO audit_log (user_id, action, resource, timestamp) VALUES ($1, $2, $3, NOW())", avgLatencyMs: 0.4, execPerHour: 20000, database: "app_db", user: "api_service" },
  { text: "SELECT p.*, ARRAY_AGG(t.name) AS tags FROM products p LEFT JOIN product_tags pt ON p.id = pt.product_id LEFT JOIN tags t ON pt.tag_id = t.id GROUP BY p.id LIMIT 100", avgLatencyMs: 85.0, execPerHour: 150, database: "app_db", user: "catalog_service" },
  { text: "DELETE FROM sessions WHERE expires_at < NOW()", avgLatencyMs: 5.2, execPerHour: 60, database: "app_db", user: "cleanup_worker" },
  { text: "SELECT * FROM notifications WHERE user_id = $1 AND read = false ORDER BY created_at DESC", avgLatencyMs: 1.8, execPerHour: 4000, database: "app_db", user: "notification_service" },
  { text: "UPDATE orders SET status = $2, updated_at = NOW() WHERE id = $1", avgLatencyMs: 0.9, execPerHour: 3000, database: "app_db", user: "order_worker" },
  { text: "SELECT SUM(amount) FROM payments WHERE order_id = ANY($1::uuid[])", avgLatencyMs: 2.5, execPerHour: 2500, database: "app_db", user: "payment_service" },
  { text: "SELECT * FROM inventory WHERE product_id = $1 FOR UPDATE", avgLatencyMs: 1.1, execPerHour: 7000, database: "app_db", user: "inventory_service" },
  { text: "UPDATE inventory SET stock = stock - $2 WHERE product_id = $1 AND stock >= $2", avgLatencyMs: 0.7, execPerHour: 5500, database: "app_db", user: "inventory_service" },
  { text: "SELECT EXTRACT(EPOCH FROM (NOW() - pg_postmaster_start_time())) AS uptime_seconds", avgLatencyMs: 0.1, execPerHour: 360, database: "postgres", user: "monitoring" },
  { text: "SELECT datname, numbackends, xact_commit, xact_rollback, blks_read, blks_hit FROM pg_stat_database", avgLatencyMs: 5.0, execPerHour: 720, database: "postgres", user: "monitoring" },
  { text: "SELECT relname, n_live_tup, n_dead_tup, last_vacuum, last_autovacuum FROM pg_stat_user_tables", avgLatencyMs: 15.0, execPerHour: 360, database: "app_db", user: "monitoring" },
  { text: "SELECT pid, now() - pg_stat_activity.query_start AS duration, query, state FROM pg_stat_activity WHERE state != 'idle' ORDER BY duration DESC", avgLatencyMs: 8.0, execPerHour: 720, database: "postgres", user: "monitoring" },
  { text: "CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_orders_user_created ON orders (user_id, created_at DESC)", avgLatencyMs: 3500.0, execPerHour: 1, database: "app_db", user: "migration_user" },
  { text: "VACUUM (ANALYZE, VERBOSE) orders", avgLatencyMs: 2800.0, execPerHour: 2, database: "app_db", user: "autovacuum" },
  { text: "SELECT query, calls, total_exec_time, mean_exec_time, max_exec_time FROM pg_stat_statements ORDER BY total_exec_time DESC LIMIT 20", avgLatencyMs: 25.0, execPerHour: 60, database: "postgres", user: "monitoring" },
  { text: "SELECT slot_name, active, confirmed_flush_lsn FROM pg_replication_slots", avgLatencyMs: 0.5, execPerHour: 720, database: "postgres", user: "monitoring" },
  { text: "SELECT client_addr, state, sent_lsn, write_lsn, flush_lsn, replay_lsn, replay_lag FROM pg_stat_replication", avgLatencyMs: 1.0, execPerHour: 720, database: "postgres", user: "monitoring" },
];

// RDS events for seed
const RDS_EVENTS = [
  { category: "backup", message: "Finished DB Instance backup" },
  { category: "backup", message: "Backing up DB instance" },
  { category: "creation", message: "DB instance created" },
  { category: "failover", message: "Multi-AZ instance failover started" },
  { category: "failover", message: "Multi-AZ instance failover completed" },
  { category: "maintenance", message: "Applying patch for PostgreSQL engine" },
  { category: "maintenance", message: "Maintenance window started" },
  { category: "maintenance", message: "Maintenance window ended" },
  { category: "notification", message: "Storage autoscaling triggered: increasing allocated storage" },
  { category: "notification", message: "DB parameter group modified" },
  { category: "notification", message: "Security group modified" },
  { category: "recovery", message: "DB instance restarted" },
  { category: "recovery", message: "Database recovery completed" },
  { category: "replication", message: "Read replica created: prod-pg-replica-01" },
  { category: "replication", message: "Replication slot active" },
  { category: "storage", message: "Free storage space is below 20%" },
  { category: "storage", message: "Storage optimization in progress" },
  { category: "upgrade", message: "Auto minor version upgrade applied: 16.3 to 16.4" },
  { category: "notification", message: "Enhanced Monitoring enabled" },
  { category: "notification", message: "Performance Insights enabled" },
];

function randomInRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function formatTs(date: Date): string {
  return date.toISOString();
}

export class DbAwsRdsPostgresqlClickHouseSeed implements ClickHouseSeed {
  name = "DbAwsRdsPostgresqlClickHouseSeed";
  moduleName = "monitoring-db-aws-rds-postgresql";
  order = 1;
  dependencies: string[] = [];

  private readonly logger = new Logger(DbAwsRdsPostgresqlClickHouseSeed.name);

  async run(client: ClickHouseClient, database: string): Promise<void> {
    this.logger.log(`Seeding RDS PostgreSQL ClickHouse data...`);

    const now = Date.now();
    const twentyFourHoursAgo = now - 24 * 60 * 60 * 1000;

    // Generate data for all instances
    for (const instance of INSTANCES) {
      await this.seedMetrics(client, database, instance, twentyFourHoursAgo, now);
      await this.seedReplicaLag(client, database, instance, twentyFourHoursAgo, now);
      await this.seedPIWaitEvents(client, database, instance, twentyFourHoursAgo, now);
      await this.seedQueries(client, database, instance, twentyFourHoursAgo, now);
      await this.seedEvents(client, database, instance, twentyFourHoursAgo, now);
    }

    this.logger.log(`RDS PostgreSQL ClickHouse seed completed`);
  }

  // ===========================================================================
  // CloudWatch Metrics (24h, 60s intervals)
  // ===========================================================================

  private async seedMetrics(
    client: ClickHouseClient,
    database: string,
    instance: (typeof INSTANCES)[0],
    startTime: number,
    endTime: number,
  ): Promise<void> {
    const metrics: Array<Record<string, unknown>> = [];
    const interval = 60 * 1000; // 60s
    const totalPoints = Math.floor((endTime - startTime) / interval);

    // Scale metrics based on instance class
    const scale = instance.class.includes("xlarge") ? 1.0 : instance.class.includes("large") ? 0.6 : 0.3;

    for (let i = 0; i < totalPoints; i++) {
      const ts = new Date(startTime + i * interval);

      // Add time-of-day patterns (higher during business hours)
      const hour = ts.getUTCHours();
      const isBusinessHour = hour >= 13 && hour <= 22; // UTC 13-22 = 8AM-5PM EST
      const businessMultiplier = isBusinessHour ? 1.5 : 0.7;

      for (const metricDef of METRIC_DEFINITIONS) {
        const baseValue = randomInRange(metricDef.min, metricDef.max);
        const value = baseValue * scale * businessMultiplier;

        metrics.push({
          timestamp: formatTs(ts),
          organization_id: DEFAULT_ORG_ID,
          instance_id: instance.id,
          metric_name: metricDef.name,
          metric_value: Math.max(0, value),
          source: "cloudwatch",
          labels: {
            db_instance_identifier: instance.identifier,
            instance_class: instance.class,
            engine: "postgres",
          },
        });

        // Insert in batches of 5000
        if (metrics.length >= 5000) {
          await client.insert({
            table: `${database}.db_rds_postgresql_metrics`,
            values: metrics,
            format: "JSONEachRow",
          });
          metrics.length = 0;
        }
      }
    }

    // Insert remaining
    if (metrics.length > 0) {
      await client.insert({
        table: `${database}.db_rds_postgresql_metrics`,
        values: metrics,
        format: "JSONEachRow",
      });
    }

    this.logger.log(`Seeded metrics for ${instance.identifier}`);
  }

  // ===========================================================================
  // Replica Lag Metrics (for primary instance)
  // ===========================================================================

  private async seedReplicaLag(
    client: ClickHouseClient,
    database: string,
    instance: (typeof INSTANCES)[0],
    startTime: number,
    endTime: number,
  ): Promise<void> {
    if (!instance.isPrimary) return;

    const metrics: Array<Record<string, unknown>> = [];
    const interval = 60 * 1000;
    const totalPoints = Math.floor((endTime - startTime) / interval);

    for (let i = 0; i < totalPoints; i++) {
      const ts = new Date(startTime + i * interval);

      // Replica lag: mostly low (0.5-5s), occasional spikes (10-30s)
      const spike = Math.random() < 0.02; // 2% chance of spike
      const lagSeconds = spike ? randomInRange(10, 30) : randomInRange(0.5, 5);

      metrics.push({
        timestamp: formatTs(ts),
        organization_id: DEFAULT_ORG_ID,
        instance_id: instance.id,
        metric_name: "ReplicaLag",
        metric_value: lagSeconds,
        source: "cloudwatch",
        labels: {
          db_instance_identifier: instance.identifier,
          replica_identifier: "prod-pg-replica-01",
        },
      });
    }

    if (metrics.length > 0) {
      await client.insert({
        table: `${database}.db_rds_postgresql_metrics`,
        values: metrics,
        format: "JSONEachRow",
      });
    }

    this.logger.log(`Seeded replica lag for ${instance.identifier}`);
  }

  // ===========================================================================
  // Performance Insights Wait Events
  // ===========================================================================

  private async seedPIWaitEvents(
    client: ClickHouseClient,
    database: string,
    instance: (typeof INSTANCES)[0],
    startTime: number,
    endTime: number,
  ): Promise<void> {
    if (instance.class === "db.t3.medium") return; // No PI for small instances

    const piMetrics: Array<Record<string, unknown>> = [];
    const interval = 60 * 1000;
    const totalPoints = Math.floor((endTime - startTime) / interval);

    for (let i = 0; i < totalPoints; i++) {
      const ts = new Date(startTime + i * interval);

      for (const we of PG_WAIT_EVENTS) {
        // Add some variance to load values
        const baseLoad = we.percentage / 100 * (instance.class.includes("xlarge") ? 4 : 2);
        const load = baseLoad * randomInRange(0.7, 1.3);

        piMetrics.push({
          timestamp: formatTs(ts),
          organization_id: DEFAULT_ORG_ID,
          instance_id: instance.id,
          metric: "db.load.avg",
          dimension_group: "db.wait_event_type",
          dimension_value: `${we.type}:${we.event}`,
          value: Math.max(0, load),
        });

        if (piMetrics.length >= 5000) {
          await client.insert({
            table: `${database}.db_rds_postgresql_pi_metrics`,
            values: piMetrics,
            format: "JSONEachRow",
          });
          piMetrics.length = 0;
        }
      }
    }

    if (piMetrics.length > 0) {
      await client.insert({
        table: `${database}.db_rds_postgresql_pi_metrics`,
        values: piMetrics,
        format: "JSONEachRow",
      });
    }

    this.logger.log(`Seeded PI wait events for ${instance.identifier}`);
  }

  // ===========================================================================
  // pg_stat_statements Queries
  // ===========================================================================

  private async seedQueries(
    client: ClickHouseClient,
    database: string,
    instance: (typeof INSTANCES)[0],
    startTime: number,
    endTime: number,
  ): Promise<void> {
    const queries: Array<Record<string, unknown>> = [];
    const interval = 60 * 60 * 1000; // 1h snapshots
    const totalPoints = Math.floor((endTime - startTime) / interval);

    for (let i = 0; i < totalPoints; i++) {
      const ts = new Date(startTime + i * interval);

      // Select a subset of queries (10-15 per snapshot for realistic data)
      const queryCount = Math.floor(randomInRange(10, 15));
      const selectedQueries = PG_QUERIES
        .sort(() => Math.random() - 0.5)
        .slice(0, queryCount);

      for (const q of selectedQueries) {
        const execCount = Math.floor(q.execPerHour * randomInRange(0.8, 1.2));
        const avgLatency = q.avgLatencyMs * randomInRange(0.7, 1.3);

        queries.push({
          timestamp: formatTs(ts),
          organization_id: DEFAULT_ORG_ID,
          instance_id: instance.id,
          query_id: `q_${Math.abs(q.text.split("").reduce((a, c) => ((a << 5) - a + c.charCodeAt(0)) | 0, 0)).toString(16)}`,
          query_text: q.text,
          database_name: q.database,
          user: q.user,
          source: "pg_stat_statements",
          exec_count: execCount,
          total_latency_ms: avgLatency * execCount,
          avg_latency_ms: avgLatency,
          rows_processed: Math.floor(execCount * randomInRange(1, 50)),
          shared_blks_hit: Math.floor(execCount * randomInRange(10, 100)),
          shared_blks_read: Math.floor(execCount * randomInRange(0, 20)),
          temp_blks_read: Math.floor(execCount * randomInRange(0, 5)),
          temp_blks_written: Math.floor(execCount * randomInRange(0, 3)),
          blk_read_time_ms: randomInRange(0, 50),
          blk_write_time_ms: randomInRange(0, 30),
          wal_records: Math.floor(execCount * randomInRange(0, 10)),
          wal_bytes: Math.floor(execCount * randomInRange(100, 5000)),
          deadlocks: Math.random() < 0.01 ? 1 : 0, // Rare deadlocks
        });

        if (queries.length >= 5000) {
          await client.insert({
            table: `${database}.db_rds_postgresql_queries`,
            values: queries,
            format: "JSONEachRow",
          });
          queries.length = 0;
        }
      }
    }

    if (queries.length > 0) {
      await client.insert({
        table: `${database}.db_rds_postgresql_queries`,
        values: queries,
        format: "JSONEachRow",
      });
    }

    this.logger.log(`Seeded queries for ${instance.identifier}`);
  }

  // ===========================================================================
  // RDS Events
  // ===========================================================================

  private async seedEvents(
    client: ClickHouseClient,
    database: string,
    instance: (typeof INSTANCES)[0],
    startTime: number,
    endTime: number,
  ): Promise<void> {
    const events: Array<Record<string, unknown>> = [];
    const eventCount = Math.floor(randomInRange(15, 20));
    const timeSpan = endTime - startTime;

    for (let i = 0; i < eventCount; i++) {
      const eventDef = RDS_EVENTS[i % RDS_EVENTS.length];
      const ts = new Date(startTime + Math.random() * timeSpan);

      events.push({
        timestamp: formatTs(ts),
        organization_id: DEFAULT_ORG_ID,
        instance_id: instance.id,
        source_type: "db-instance",
        event_category: eventDef.category,
        message: `[${instance.identifier}] ${eventDef.message}`,
      });
    }

    if (events.length > 0) {
      await client.insert({
        table: `${database}.db_rds_postgresql_events`,
        values: events,
        format: "JSONEachRow",
      });
    }

    this.logger.log(`Seeded ${events.length} events for ${instance.identifier}`);
  }
}
