import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "../../../../../../../database/shared/BaseClickHouseMigration";

/**
 * Creates the kubernetes_network_flows table for pod-to-pod, pod-to-service,
 * and external-to-ingress traffic flow data collected by the TFO Agent's eBPF
 * collector or Cilium Hubble integration.
 *
 * Schema aligned with Hubble flow event model:
 * - source/target identity (namespace, pod, IP, port, labels)
 * - verdict (FORWARDED, DROPPED, AUDIT)
 * - L4/L7 metadata (protocol, HTTP status, DNS query)
 * - Rollup views: 1h (90d TTL), 1d (365d TTL)
 */
export class CreateK8sNetworkFlows1721500000013 extends BaseClickHouseMigration {
  name = "CreateK8sNetworkFlows1721500000013";
  moduleName = "monitoring-network-map";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating kubernetes_network_flows table...");

    // ── Raw flow events ──────────────────────────────────────────────────
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.kubernetes_network_flows (
          timestamp          DateTime64(3) NOT NULL,
          cluster_id         UUID NOT NULL,
          source_namespace   LowCardinality(String),
          source_pod         String,
          source_ip          String,
          source_port        UInt16,
          source_labels      Map(String, String),
          target_namespace   LowCardinality(String),
          target_pod         String,
          target_ip          String,
          target_port        UInt16,
          target_labels      Map(String, String),
          target_service     LowCardinality(String) DEFAULT '',
          protocol           LowCardinality(String) DEFAULT 'TCP',
          direction          LowCardinality(String) DEFAULT 'EGRESS',
          verdict            LowCardinality(String) DEFAULT 'FORWARDED',
          bytes_sent         UInt64 DEFAULT 0,
          bytes_received     UInt64 DEFAULT 0,
          packets_sent       UInt64 DEFAULT 0,
          packets_received   UInt64 DEFAULT 0,
          retransmits        UInt32 DEFAULT 0,
          rtt_ms             Float32 DEFAULT 0,
          http_status_code   UInt16 DEFAULT 0,
          dns_query          String DEFAULT '',
          is_external        UInt8 DEFAULT 0,
          organization_id    UUID NOT NULL,
          workspace_id       String DEFAULT '',
          tenant_id          String DEFAULT ''
        )
        ENGINE = MergeTree()
        PARTITION BY toYYYYMM(timestamp)
        ORDER BY (cluster_id, source_namespace, target_namespace, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
        SETTINGS index_granularity = 8192
      `,
    });

    this.log("Creating kubernetes_network_flows_1h MV...");

    // ── 1-hour rollup ────────────────────────────────────────────────────
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.kubernetes_network_flows_1h
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(hour)
        ORDER BY (cluster_id, source_namespace, target_namespace, source_pod, target_pod, target_service, protocol, verdict, direction, organization_id, hour)
        TTL toDateTime(hour) + INTERVAL 90 DAY
        AS SELECT
          toStartOfHour(timestamp) AS hour,
          cluster_id,
          source_namespace,
          source_pod,
          target_namespace,
          target_pod,
          target_service,
          protocol,
          direction,
          verdict,
          sum(bytes_sent) AS bytes_sent,
          sum(bytes_received) AS bytes_received,
          sum(packets_sent) AS packets_sent,
          sum(packets_received) AS packets_received,
          sum(retransmits) AS retransmits,
          avg(rtt_ms) AS avg_rtt_ms,
          count() AS flow_count,
          organization_id
        FROM ${database}.kubernetes_network_flows
        GROUP BY hour, cluster_id, source_namespace, source_pod, target_namespace,
                 target_pod, target_service, protocol, direction, verdict, organization_id
      `,
    });

    this.log("Creating kubernetes_network_flows_1d MV...");

    // ── 1-day rollup ─────────────────────────────────────────────────────
    await client.command({
      query: `
        CREATE MATERIALIZED VIEW IF NOT EXISTS ${database}.kubernetes_network_flows_1d
        ENGINE = SummingMergeTree()
        PARTITION BY toYYYYMM(day)
        ORDER BY (cluster_id, source_namespace, target_namespace, target_service, protocol, verdict, direction, organization_id, day)
        TTL toDateTime(day) + INTERVAL 365 DAY
        AS SELECT
          toStartOfDay(timestamp) AS day,
          cluster_id,
          source_namespace,
          target_namespace,
          target_service,
          protocol,
          direction,
          verdict,
          sum(bytes_sent) AS bytes_sent,
          sum(bytes_received) AS bytes_received,
          sum(packets_sent) AS packets_sent,
          sum(packets_received) AS packets_received,
          sum(retransmits) AS retransmits,
          avg(rtt_ms) AS avg_rtt_ms,
          count() AS flow_count,
          organization_id
        FROM ${database}.kubernetes_network_flows
        GROUP BY day, cluster_id, source_namespace, target_namespace,
                 target_service, protocol, direction, verdict, organization_id
      `,
    });

    this.log("kubernetes_network_flows tables created successfully.");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.kubernetes_network_flows_1d` });
    await client.command({ query: `DROP VIEW IF EXISTS ${database}.kubernetes_network_flows_1h` });
    await client.command({ query: `DROP TABLE IF EXISTS ${database}.kubernetes_network_flows` });
  }
}
