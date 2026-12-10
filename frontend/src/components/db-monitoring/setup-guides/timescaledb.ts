import type { GuideBuilder } from "./types";

export const buildTimescaledbGuide: GuideBuilder = ({ instance, isCloudProvider }) => {
  const host = instance.host;
  const port = instance.port;
  const dbName = instance.databaseName || "telemetryflow_monitor";

  return {
    intro: `TimescaleDB runs on PostgreSQL and reuses the same \`pg_stat_statements\` source (agent type \`qan-timescaledb-pgstatements\`). The setup is identical to PostgreSQL with one extra extension to install. The platform buckets TimescaleDB under its own module page so hypertable compression and continuous aggregate health can be correlated with QAN data.`,
    steps: [
      {
        title: "Connect as superuser",
        description: "Use the postgres superuser account.",
        snippets: [
          {
            label: "PSQL CLI",
            language: "bash",
            code: `psql -h ${host} -p ${port} -U postgres -d ${dbName}`,
          },
        ],
      },
      {
        title: "Enable shared_preload_libraries",
        description: `Both \`timescaledb\` and \`pg_stat_statements\` must be loaded at startup.`,
        warning: isCloudProvider
          ? "On managed TimescaleDB (cloud), this is preconfigured. Skip to the next step."
          : "Requires PostgreSQL restart.",
        snippets: [
          {
            label: "postgresql.conf",
            language: "text",
            code: `# Add to postgresql.conf (requires restart):
shared_preload_libraries = 'timescaledb,pg_stat_statements'
timescaledb.max_background_workers = 8
pg_stat_statements.max = 10000
pg_stat_statements.track = 'all'
track_io_timing = on
track_activity_query_size = 4096

# Restart PostgreSQL after saving:
# sudo systemctl restart postgresql`,
          },
        ],
      },
      {
        title: "Create the extensions and monitoring role",
        description: `Install both extensions in every database you want QAN for. TimescaleDB must be added before pg_stat_statements for hypertable instrumentation to be tracked.`,
        snippets: [
          {
            label: "SQL",
            language: "sql",
            code: `\\connect ${dbName}

-- TimescaleDB first (must be the first extension in the database)
CREATE EXTENSION IF NOT EXISTS timescaledb;

-- Then pg_stat_statements for QAN
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;

-- Monitoring role
CREATE ROLE tfo_monitor WITH LOGIN PASSWORD '<STRONG_PASSWORD>';
GRANT pg_read_all_stats TO tfo_monitor;
GRANT pg_stat_scan_tables TO tfo_monitor;
GRANT CONNECT ON DATABASE ${dbName} TO tfo_monitor;
GRANT USAGE ON SCHEMA public TO tfo_monitor;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO tfo_monitor;
GRANT SELECT ON ALL FOREIGN TABLES IN SCHEMA public TO tfo_monitor;`,
          },
        ],
      },
      {
        title: "Wire the instance in the agent",
        description: `Tag the instance as \`variant: timescaledb\` so the platform groups it under the TimescaleDB module page rather than the generic PostgreSQL page.`,
        snippets: [
          {
            label: "tfo-agent.yaml",
            language: "yaml",
            code: `timescaledb:
  enabled: true
  query_interval: 60s
  collect_pg_stat_statements: true
  top_queries_limit: 200
  instances:
    - name: "${instance.name || "tsdb-primary"}"
      host: "${host}"
      port: ${port}
      user: "tfo_monitor"
      password: "\${TSDB_PASSWORD}"
      dbname: "${dbName}"
      sslmode: "${isCloudProvider ? "require" : "prefer"}"
      tags:
        env: "production"
        variant: "timescaledb"`,
          },
        ],
      },
      {
        title: "Verify QAN Data Collection",
        description: "Check that both hypertables and pg_stat_statements are visible.",
        snippets: [
          {
            label: "Verification Queries",
            language: "sql",
            code: `-- Hypertables registered
SELECT hypertable_name, num_chunks, compression_enabled
  FROM timescaledb_information.hypertables
  LIMIT 10;

-- Query stats (QAN source)
SELECT query, calls, total_exec_time, rows
  FROM pg_stat_statements
  ORDER BY total_exec_time DESC
  LIMIT 10;`,
          },
        ],
      },
    ],
  };
};
