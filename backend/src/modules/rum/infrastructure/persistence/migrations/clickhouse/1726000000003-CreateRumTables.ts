/**
 * RUM Migration (ClickHouse): Create RUM base tables
 * Timestamp: 1726000000003 (RUM module range 1726*)
 *
 * Real User Monitoring time-series store. Browser-shipped OTLP is normalized into:
 * - rum_sessions   : one row per visitor session (device/geo/bot + rollup counts)
 * - rum_views      : one row per page view with Core Web Vitals (LCP/INP/CLS/FCP/TTFB)
 * - rum_errors     : JS exceptions (server-side fingerprinted, first/last seen)
 * - rum_resources  : fetch/XHR timing with W3C trace_id for backend correlation
 *
 * Discipline (backend/CLAUDE.md):
 * - Always ${database}. prefixed (never land in `default`)
 * - DateTime64(3) time columns + now64(3) defaults; query boundaries use
 *   parseDateTime64BestEffort at the repository layer
 * - ORDER BY (organization_id, app_id, <time>) — key columns are immutable
 * - TTL 30 DAY default (short RUM retention)
 */

import { ClickHouseClient } from '@clickhouse/client';
import { BaseClickHouseMigration } from '../../../../../../database/shared/BaseClickHouseMigration';

export class CreateRumTables1726000000003 extends BaseClickHouseMigration {
  name = 'CreateRumTables1726000000003';
  moduleName = 'rum';

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Creating RUM tables...');

    await this.createDatabaseIfNotExists(client, database);

    // =========================================================================
    // rum_sessions
    // =========================================================================
    await this.createTableIfNotExists(
      client,
      database,
      'rum_sessions',
      `
      CREATE TABLE IF NOT EXISTS ${database}.rum_sessions (
        session_id       String,
        organization_id  String,
        app_id           String,
        user_ref         String DEFAULT '',
        country          LowCardinality(String) DEFAULT '',
        device_type      LowCardinality(String) DEFAULT '',
        browser          LowCardinality(String) DEFAULT '',
        os               LowCardinality(String) DEFAULT '',
        is_bot           UInt8 DEFAULT 0,
        view_count       UInt32 DEFAULT 0,
        error_count      UInt32 DEFAULT 0,
        duration_ms      UInt32 DEFAULT 0,
        started_at       DateTime64(3) DEFAULT now64(3)
      )
      ENGINE = MergeTree()
      PARTITION BY toYYYYMM(started_at)
      ORDER BY (organization_id, app_id, started_at)
      TTL toDateTime(started_at) + INTERVAL 30 DAY
      SETTINGS index_granularity = 8192
      `,
    );

    // =========================================================================
    // rum_views (Core Web Vitals per page view)
    // =========================================================================
    await this.createTableIfNotExists(
      client,
      database,
      'rum_views',
      `
      CREATE TABLE IF NOT EXISTS ${database}.rum_views (
        view_id            String,
        session_id         String,
        organization_id    String,
        app_id             String,
        url_path           String DEFAULT '',
        lcp_ms             Float32 DEFAULT 0,
        inp_ms             Float32 DEFAULT 0,
        cls                Float32 DEFAULT 0,
        fcp_ms             Float32 DEFAULT 0,
        ttfb_ms            Float32 DEFAULT 0,
        load_ms            Float32 DEFAULT 0,
        interaction_count  UInt32 DEFAULT 0,
        timestamp          DateTime64(3) DEFAULT now64(3)
      )
      ENGINE = MergeTree()
      PARTITION BY toYYYYMM(timestamp)
      ORDER BY (organization_id, app_id, timestamp)
      TTL toDateTime(timestamp) + INTERVAL 30 DAY
      SETTINGS index_granularity = 8192
      `,
    );

    // =========================================================================
    // rum_errors (server-side fingerprinted JS exceptions)
    // =========================================================================
    await this.createTableIfNotExists(
      client,
      database,
      'rum_errors',
      `
      CREATE TABLE IF NOT EXISTS ${database}.rum_errors (
        error_id         String,
        session_id       String,
        view_id          String DEFAULT '',
        organization_id  String,
        app_id           String,
        fingerprint      String DEFAULT '',
        type             LowCardinality(String) DEFAULT '',
        message          String DEFAULT '',
        stack_preview    String DEFAULT '',
        release          LowCardinality(String) DEFAULT '',
        count            UInt32 DEFAULT 1,
        first_seen       DateTime64(3) DEFAULT now64(3),
        last_seen        DateTime64(3) DEFAULT now64(3),
        timestamp        DateTime64(3) DEFAULT now64(3)
      )
      ENGINE = MergeTree()
      PARTITION BY toYYYYMM(timestamp)
      ORDER BY (organization_id, app_id, timestamp)
      TTL toDateTime(timestamp) + INTERVAL 30 DAY
      SETTINGS index_granularity = 8192
      `,
    );

    // =========================================================================
    // rum_resources (fetch/XHR timing + backend-trace correlation)
    // =========================================================================
    await this.createTableIfNotExists(
      client,
      database,
      'rum_resources',
      `
      CREATE TABLE IF NOT EXISTS ${database}.rum_resources (
        resource_id      String,
        session_id       String,
        view_id          String DEFAULT '',
        organization_id  String,
        app_id           String,
        method           LowCardinality(String) DEFAULT '',
        url_host         String DEFAULT '',
        url_path         String DEFAULT '',
        status_code      UInt16 DEFAULT 0,
        duration_ms      Float32 DEFAULT 0,
        trace_id         String DEFAULT '',
        timestamp        DateTime64(3) DEFAULT now64(3)
      )
      ENGINE = MergeTree()
      PARTITION BY toYYYYMM(timestamp)
      ORDER BY (organization_id, app_id, timestamp)
      TTL toDateTime(timestamp) + INTERVAL 30 DAY
      SETTINGS index_granularity = 8192
      `,
    );

    this.log('RUM tables created successfully');
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log('Dropping RUM tables...');
    await this.dropTableIfExists(client, database, 'rum_resources');
    await this.dropTableIfExists(client, database, 'rum_errors');
    await this.dropTableIfExists(client, database, 'rum_views');
    await this.dropTableIfExists(client, database, 'rum_sessions');
    this.log('RUM tables dropped');
  }
}
