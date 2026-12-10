import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * Creates the kubernetes_events table and an hourly rollup materialized view.
 *
 * Table design:
 *  - One row per K8s event collected by the TFO Agent KUBERNETES-EVENTS collector
 *  - Supports filtered queries: by cluster, namespace, type, reason, involved resource
 *  - TTL 14 days for raw events (events are moderate volume)
 *
 * Materialized view (hourly event count):
 *  - kubernetes_events_hourly — for event rate charts and trend analysis
 */
export class CreateK8sEventsTable1711000000027 extends BaseClickHouseMigration {
  name = "CreateK8sEventsTable1711000000027";
  moduleName = "monitoring-kubernetes";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating kubernetes_events table in ClickHouse...");

    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.kubernetes_events (
          timestamp        DateTime64(3),
          cluster_id       UUID,
          organization_id  String,
          workspace_id     String DEFAULT '',
          namespace        LowCardinality(String),
          type             LowCardinality(String),
          reason           LowCardinality(String),
          message          String,
          source           LowCardinality(String),
          involved_kind    LowCardinality(String),
          involved_name    String,
          count            UInt32 DEFAULT 1,
          first_timestamp  DateTime64(3),
          last_timestamp   DateTime64(3),

          INDEX idx_type type TYPE set(4) GRANULARITY 1,
          INDEX idx_reason reason TYPE bloom_filter GRANULARITY 1,
          INDEX idx_involved_kind involved_kind TYPE set(20) GRANULARITY 1,
          INDEX idx_organization organization_id TYPE bloom_filter GRANULARITY 1
        ) ENGINE = MergeTree()
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (cluster_id, namespace, type, reason, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 14 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    this.log("Creating kubernetes_events_hourly materialized view...");

    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.kubernetes_events_hourly
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMMDD(hour)
        ORDER BY (cluster_id, namespace, type, reason, involved_kind, organization_id, hour)
        TTL toDateTime(hour) + INTERVAL 90 DAY
        AS SELECT
          toStartOfHour(timestamp)   AS hour,
          cluster_id,
          organization_id,
          namespace,
          type,
          reason,
          involved_kind,
          count()                    AS event_count,
          sum(count)                 AS total_occurrences
        FROM ${database}.kubernetes_events
        GROUP BY hour, cluster_id, organization_id, namespace, type, reason, involved_kind
      `,
    });

    this.log("kubernetes_events table and MV created successfully");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Dropping kubernetes_events MV and table...");
    await client.command({
      query: `DROP VIEW IF EXISTS ${database}.kubernetes_events_hourly`,
    });
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.kubernetes_events`,
    });
    this.log("kubernetes_events dropped");
  }
}
