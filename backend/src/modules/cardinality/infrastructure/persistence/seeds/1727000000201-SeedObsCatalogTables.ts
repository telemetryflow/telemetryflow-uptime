import { DataSource } from 'typeorm';
import { BaseSeed } from '../../../../../database/shared/BaseSeed';

/**
 * Cardinality Seed (PostgreSQL): register KNOWN signal tables into
 * obs_catalog_tables as platform-global catalog rows (organization_id = NULL),
 * each tagged with the TFO-Agent collector capability that feeds it.
 * Timestamp: 1727000000201 (Cardinality module range 1727*)
 *
 * Brand-neutral, no secrets, no defaults/whitelists beyond the collector
 * capability tag. Idempotent — re-running never duplicates a platform row.
 *
 * Table names are grounded in the live ClickHouse `telemetryflow_db` schema
 * (verified 2026-09-27). `rum_*` is registered BY NAME as PLANNED
 * (is_planned = true) — its tables do not exist yet. `llm_*` are live tables
 * created by the ai-obs 1725* ClickHouse migrations.
 */

type SignalTable = {
  table: string;
  signal: string;
  capability: string;
  module: string;
  mv?: boolean;
  planned?: boolean;
};

// Collector capability tags (TFO-Agent collector matrix).
const CAP = {
  OTLP_METRICS: 'otlp_metrics',
  OTLP_LOGS: 'otlp_logs',
  OTLP_TRACES: 'otlp_traces',
  INFRA_VM: 'infra_vm',
  KUBERNETES: 'kubernetes',
  DB_MONITORING: 'db_monitoring',
  CACHE: 'cache',
  QUEUE: 'queue',
  NETWORK: 'network',
  UPTIME: 'uptime',
  RUM: 'rum',
  AI_OBS: 'ai_obs',
} as const;

const SIGNAL_TABLES: SignalTable[] = [
  // ---- OTLP-native metrics (base + rollup MVs) ----
  { table: 'metrics', signal: 'metrics', capability: CAP.OTLP_METRICS, module: 'telemetry' },
  { table: 'metrics_1m', signal: 'metrics', capability: CAP.OTLP_METRICS, module: 'telemetry', mv: true },
  { table: 'metrics_5m', signal: 'metrics', capability: CAP.OTLP_METRICS, module: 'telemetry', mv: true },
  { table: 'metrics_15m', signal: 'metrics', capability: CAP.OTLP_METRICS, module: 'telemetry', mv: true },
  { table: 'metrics_1h', signal: 'metrics', capability: CAP.OTLP_METRICS, module: 'telemetry', mv: true },
  { table: 'metrics_6h', signal: 'metrics', capability: CAP.OTLP_METRICS, module: 'telemetry', mv: true },
  { table: 'metrics_1d', signal: 'metrics', capability: CAP.OTLP_METRICS, module: 'telemetry', mv: true },
  { table: 'prometheus_metrics', signal: 'metrics', capability: CAP.OTLP_METRICS, module: 'telemetry' },

  // ---- OTLP-native logs ----
  { table: 'logs', signal: 'logs', capability: CAP.OTLP_LOGS, module: 'telemetry' },
  { table: 'logs_errors', signal: 'logs', capability: CAP.OTLP_LOGS, module: 'telemetry', mv: true },

  // ---- OTLP-native traces ----
  { table: 'traces', signal: 'traces', capability: CAP.OTLP_TRACES, module: 'telemetry' },
  { table: 'traces_errors', signal: 'traces', capability: CAP.OTLP_TRACES, module: 'telemetry', mv: true },

  // ---- Infra / VM ----
  { table: 'vm_metrics', signal: 'infra', capability: CAP.INFRA_VM, module: 'monitoring' },

  // ---- Kubernetes ----
  { table: 'kubernetes_metrics', signal: 'kubernetes', capability: CAP.KUBERNETES, module: 'monitoring' },
  { table: 'kubernetes_events', signal: 'kubernetes', capability: CAP.KUBERNETES, module: 'monitoring' },
  { table: 'kubernetes_pod_logs', signal: 'kubernetes', capability: CAP.KUBERNETES, module: 'monitoring' },
  { table: 'kubernetes_node_logs', signal: 'kubernetes', capability: CAP.KUBERNETES, module: 'monitoring' },
  { table: 'kubernetes_network_flows', signal: 'kubernetes', capability: CAP.KUBERNETES, module: 'monitoring' },

  // ---- Database monitoring (incl. QAN) ----
  { table: 'db_mysql_metrics', signal: 'db', capability: CAP.DB_MONITORING, module: 'db-monitoring' },
  { table: 'db_mysql_queries', signal: 'db', capability: CAP.DB_MONITORING, module: 'db-monitoring' },
  { table: 'db_postgresql_metrics', signal: 'db', capability: CAP.DB_MONITORING, module: 'db-monitoring' },
  { table: 'db_postgresql_queries', signal: 'db', capability: CAP.DB_MONITORING, module: 'db-monitoring' },
  { table: 'db_mongodb_metrics', signal: 'db', capability: CAP.DB_MONITORING, module: 'db-monitoring' },
  { table: 'db_mongodb_queries', signal: 'db', capability: CAP.DB_MONITORING, module: 'db-monitoring' },
  { table: 'db_mssql_metrics', signal: 'db', capability: CAP.DB_MONITORING, module: 'db-monitoring' },
  { table: 'db_mssql_queries', signal: 'db', capability: CAP.DB_MONITORING, module: 'db-monitoring' },
  { table: 'db_clickhouse_metrics', signal: 'db', capability: CAP.DB_MONITORING, module: 'db-monitoring' },
  { table: 'db_clickhouse_queries', signal: 'db', capability: CAP.DB_MONITORING, module: 'db-monitoring' },
  { table: 'db_dynamodb_metrics', signal: 'db', capability: CAP.DB_MONITORING, module: 'db-monitoring' },
  { table: 'db_aurora_metrics', signal: 'db', capability: CAP.DB_MONITORING, module: 'db-monitoring' },
  { table: 'db_aurora_queries', signal: 'db', capability: CAP.DB_MONITORING, module: 'db-monitoring' },
  { table: 'db_cockroachdb_metrics', signal: 'db', capability: CAP.DB_MONITORING, module: 'db-monitoring' },
  { table: 'db_cockroachdb_queries', signal: 'db', capability: CAP.DB_MONITORING, module: 'db-monitoring' },
  { table: 'qan_metrics', signal: 'db', capability: CAP.DB_MONITORING, module: 'db-monitoring' },

  // ---- Cache (Redis / Valkey / Memcache) ----
  { table: 'db_redis_metrics', signal: 'cache', capability: CAP.CACHE, module: 'cache-monitoring' },
  { table: 'db_valkey_metrics', signal: 'cache', capability: CAP.CACHE, module: 'cache-monitoring' },
  { table: 'db_memcache_metrics', signal: 'cache', capability: CAP.CACHE, module: 'cache-monitoring' },

  // ---- Queueing (Kafka / Confluent / RabbitMQ / NATS) ----
  { table: 'db_kafka_metrics', signal: 'queue', capability: CAP.QUEUE, module: 'queue-monitoring' },
  { table: 'db_confluent_kafka_metrics', signal: 'queue', capability: CAP.QUEUE, module: 'queue-monitoring' },
  { table: 'db_rabbitmq_metrics', signal: 'queue', capability: CAP.QUEUE, module: 'queue-monitoring' },
  { table: 'db_nats_core_metrics', signal: 'queue', capability: CAP.QUEUE, module: 'queue-monitoring' },
  { table: 'db_nats_jetstream_metrics', signal: 'queue', capability: CAP.QUEUE, module: 'queue-monitoring' },

  // ---- Network (NWM / NIC / FWM / OTM) ----
  { table: 'network_map_flows', signal: 'network', capability: CAP.NETWORK, module: 'network-map' },
  { table: 'network_map_traffic', signal: 'network', capability: CAP.NETWORK, module: 'network-map' },
  { table: 'network_map_connection_metrics', signal: 'network', capability: CAP.NETWORK, module: 'network-map' },
  { table: 'network_sensor_readings', signal: 'network', capability: CAP.NETWORK, module: 'nic-console' },
  { table: 'db_network_interface_metrics', signal: 'network', capability: CAP.NETWORK, module: 'nic-console' },
  { table: 'db_firewall_sessions', signal: 'network', capability: CAP.NETWORK, module: 'firewall' },
  { table: 'db_firewall_rule_hits', signal: 'network', capability: CAP.NETWORK, module: 'firewall' },
  { table: 'db_firewall_threat_events', signal: 'network', capability: CAP.NETWORK, module: 'firewall' },
  { table: 'db_ot_tag_values', signal: 'network', capability: CAP.NETWORK, module: 'ot-industrial' },
  { table: 'db_ot_alarms', signal: 'network', capability: CAP.NETWORK, module: 'ot-industrial' },

  // ---- Uptime ----
  { table: 'uptime_checks', signal: 'uptime', capability: CAP.UPTIME, module: 'uptime' },

  // ---- RUM (planned — registered BY NAME, tables not created yet) ----
  { table: 'rum_sessions', signal: 'rum', capability: CAP.RUM, module: 'rum', planned: true },
  { table: 'rum_views', signal: 'rum', capability: CAP.RUM, module: 'rum', planned: true },
  { table: 'rum_errors', signal: 'rum', capability: CAP.RUM, module: 'rum', planned: true },
  { table: 'rum_resources', signal: 'rum', capability: CAP.RUM, module: 'rum', planned: true },

  // ---- AI-observability (live — tables created by the ai-obs 1725* migrations) ----
  { table: 'llm_traces', signal: 'ai_obs', capability: CAP.AI_OBS, module: 'ai-intelligence' },
  { table: 'llm_spans', signal: 'ai_obs', capability: CAP.AI_OBS, module: 'ai-intelligence' },
];

export class SeedObsCatalogTables1727000000201 extends BaseSeed {
  name = 'SeedObsCatalogTables1727000000201';
  moduleName = 'cardinality';
  order = 1727000000201;
  dependencies: string[] = [];

  async run(dataSource: DataSource): Promise<void> {
    this.log(`Registering ${SIGNAL_TABLES.length} platform-global signal tables...`);

    let inserted = 0;
    let skipped = 0;

    for (const t of SIGNAL_TABLES) {
      // Idempotent platform-global insert (organization_id IS NULL) — no
      // duplicates on re-run; ON CONFLICT is not usable across NULL org so we
      // guard with WHERE NOT EXISTS on the platform row.
      // NOTE: explicit ::casts are REQUIRED — in INSERT ... SELECT (unlike
      // VALUES) Postgres does not infer target-column types for parameters,
      // so a bare $1 in the SELECT list deduces as text while the WHERE
      // comparison deduces varchar → 42P08 "inconsistent types deduced".
      const result = await dataSource.query(
        `
        INSERT INTO obs_catalog_tables
          (organization_id, table_name, signal_type, collector_capability, engine,
           module, is_materialized_view, is_planned, is_active)
        SELECT NULL, $1::varchar, $2::varchar, $3::varchar, 'clickhouse',
               $4::varchar, $5::boolean, $6::boolean, true
        WHERE NOT EXISTS (
          SELECT 1 FROM obs_catalog_tables
          WHERE organization_id IS NULL AND table_name = $1 AND deleted_at IS NULL
        )
        RETURNING id
        `,
        [t.table, t.signal, t.capability, t.module, t.mv === true, t.planned === true],
      );

      if (Array.isArray(result) && result.length > 0) {
        inserted += 1;
      } else {
        skipped += 1;
      }
    }

    this.logSuccess(`obs_catalog_tables seeded — inserted ${inserted}, skipped ${skipped}`);
  }
}
