import type { GuideBuilder } from "./types";

export const buildClickhouseGuide: GuideBuilder = ({ instance, dbTypeLabel }) => {
  const host = instance.host;
  const port = instance.port || 8123;

  return {
    intro: `To enable QAN on ${dbTypeLabel}, TelemetryFlow reads from \`system.query_log\` (agent type \`qan-clickhouse-querylog\`). You need a monitoring user with SELECT access to system tables. The agent polls for entries since the last collection timestamp and aggregates by query kind / fingerprint.`,
    steps: [
      {
        title: "Connect as default / admin",
        description:
          "Connect to ClickHouse using an admin account (typically 'default' with no password, or a custom admin user).",
        snippets: [
          {
            label: "ClickHouse Client",
            language: "bash",
            code: `clickhouse-client --host ${host} --port ${port} --user default`,
          },
        ],
      },
      {
        title: "Enable query_log",
        description:
          "query_log is usually enabled by default. Verify it's active and set the appropriate log level.",
        snippets: [
          {
            label: "SQL",
            language: "sql",
            code: `-- Check if query_log is enabled
SELECT name, value FROM system.settings
  WHERE name = 'log_queries';

-- Should be 1. If not:
SET log_queries = 1;  -- session level
-- Or in config.xml: <log_queries>1</log_queries>

-- Force the monitoring user to log queries (recommended over cluster-wide)
ALTER USER tfo_monitor SETTINGS log_queries = 1;

-- Verify query_log table has data
SELECT count() FROM system.query_log WHERE type = 'QueryFinish';`,
          },
        ],
      },
      {
        title: "Create monitoring user",
        description:
          "Create a dedicated user with read-only access to system tables.",
        snippets: [
          {
            label: "SQL",
            language: "sql",
            code: `-- Create monitoring user
CREATE USER tfo_monitor IDENTIFIED WITH sha256_password BY '<STRONG_PASSWORD>';

-- Grant SELECT on system tables for QAN + metrics
GRANT SELECT ON system.query_log TO tfo_monitor;
GRANT SELECT ON system.query_thread_log TO tfo_monitor;
GRANT SELECT ON system.metrics TO tfo_monitor;
GRANT SELECT ON system.events TO tfo_monitor;
GRANT SELECT ON system.asynchronous_metrics TO tfo_monitor;
GRANT SELECT ON system.parts TO tfo_monitor;
GRANT SELECT ON system.tables TO tfo_monitor;
GRANT SELECT ON system.databases TO tfo_monitor;
GRANT SELECT ON system.disks TO tfo_monitor;
GRANT SELECT ON system.processes TO tfo_monitor;
GRANT SELECT ON system.one TO tfo_monitor;     -- needed for cross-database rollups`,
          },
        ],
      },
      {
        title: "Wire the instance in the agent",
        description: `For cluster nodes, add the \`cluster_name\`/\`shard_num\`/\`replica_name\` tags so the platform can group them.`,
        snippets: [
          {
            label: "tfo-agent.yaml",
            language: "yaml",
            code: `clickhouse:
  enabled: true
  collection_interval: 15s
  query_log_interval: 60s        # QAN cadence
  max_query_log_rows: 10000      # cap rows scanned per pull
  instances:
    - name: "${instance.name || "ch-prod"}"
      host: "${host}"
      http_port: ${port}
      native_port: 9000
      username: "tfo_monitor"
      password: "\${CH_PASSWORD}"
      database: "default"
      tags:
        env: "production"`,
          },
        ],
      },
      {
        title: "Verify QAN Data Collection",
        description:
          "Confirm the monitoring user can read query logs.",
        snippets: [
          {
            label: "Verification Queries",
            language: "sql",
            code: `-- Connect as monitoring user
-- clickhouse-client --host ${host} --port ${port} --user tfo_monitor --password '<STRONG_PASSWORD>'

-- Should return recent queries:
SELECT
    type,
    query_duration_ms,
    read_rows,
    read_bytes,
    memory_usage,
    query
FROM system.query_log
WHERE type = 'QueryFinish'
ORDER BY event_time DESC
LIMIT 10;`,
          },
        ],
      },
    ],
  };
};
