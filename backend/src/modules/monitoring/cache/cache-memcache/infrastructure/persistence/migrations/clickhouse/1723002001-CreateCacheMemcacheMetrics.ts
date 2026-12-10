import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '@/database/shared/BaseClickHouseMigration';

/**
 * Cache Memcache Monitoring — Metrics Tables
 *
 * Stores raw time-series metrics scraped from monitored Memcache cache instances
 * (connections, get/set commands, hit ratio, memory usage, evictions, etc.).
 *
 * TTL: 7 days (raw data).
 */
export class CreateCacheMemcacheMetrics1723002001 extends BaseClickHouseMigration {
  name = 'CreateCacheMemcacheMetrics1723002001';
  moduleName = 'monitoring-cache-memcache';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating db_memcache_metrics table...');

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_memcache_metrics (
          timestamp         DateTime64(3),
          organization_id   String,
          workspace_id      String DEFAULT '',
          tenant_id         String DEFAULT '',
          instance_id       String,
          host              String DEFAULT '',
          metric_name       LowCardinality(String),
          value             Float64,
          labels            String DEFAULT '{}'
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, metric_name, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 7 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    const indexes = [
      { name: 'idx_memcache_metrics_timestamp', column: 'timestamp', type: 'minmax' },
      { name: 'idx_memcache_metrics_instance_id', column: 'instance_id', type: 'bloom_filter' },
      { name: 'idx_memcache_metrics_metric_name', column: 'metric_name', type: 'set(128)' },
      { name: 'idx_memcache_metrics_org_id', column: 'organization_id', type: 'bloom_filter' },
    ];

    for (const idx of indexes) {
      try {
        await client.command({
          query: `ALTER TABLE ${database}.db_memcache_metrics ADD INDEX IF NOT EXISTS ${idx.name} ${idx.column} TYPE ${idx.type} GRANULARITY 1`,
        });
      } catch {
        // Index may already exist
      }
    }

    this.log('db_memcache_metrics table created');

    // ---------------------------------------------------------------------------
    // db_memcache_instance_stats — per-instance latest stats snapshot
    // ---------------------------------------------------------------------------
    this.log('Creating db_memcache_instance_stats table...');

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.db_memcache_instance_stats (
          timestamp         DateTime64(3),
          organization_id   String,
          workspace_id      String DEFAULT '',
          tenant_id         String DEFAULT '',
          instance_id       String,
          host              String DEFAULT '',
          current_connections UInt64,
          total_connections  UInt64,
          get_commands       UInt64,
          set_commands       UInt64,
          hit_ratio          Float64,
          used_bytes         UInt64,
          evictions          UInt64,
          uptime_seconds     UInt64,
          labels             String DEFAULT '{}'
        )
        ENGINE = ReplacingMergeTree(timestamp)
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (organization_id, instance_id, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    try {
      await client.command({
        query: `ALTER TABLE ${database}.db_memcache_instance_stats ADD INDEX IF NOT EXISTS idx_memcache_stats_instance_id instance_id TYPE bloom_filter GRANULARITY 1`,
      });
    } catch {
      // Index may already exist
    }

    this.log('db_memcache_instance_stats table created');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Dropping db_memcache_metrics table...');
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_memcache_metrics`,
    });
    this.log('Dropping db_memcache_instance_stats table...');
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.db_memcache_instance_stats`,
    });
    this.log('Memcache metrics tables dropped');
  }
}
