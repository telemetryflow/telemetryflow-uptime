import type { GuideBuilder } from "./types";

export const buildPostgresqlGuide: GuideBuilder = ({ instance, isCloudProvider, dbTypeLabel }) => {
  const host = instance.host;
  const port = instance.port;
  const dbName = instance.databaseName || "telemetryflow_monitor";

  return {
    intro: `To enable QAN on ${dbTypeLabel}, you need the pg_stat_statements extension and a monitoring role with access to pg_stat_activity and pg_stat_statements views. Run these commands as a superuser (postgres). The agent filters by \`dbid = current_database()\`, so add one instance per database you want to monitor.`,
    steps: [
      {
        title: "Connect as superuser",
        description: "Connect using the postgres superuser account.",
        snippets: [
          {
            label: "PSQL CLI",
            language: "bash",
            code: `psql -h ${host} -p ${port} -U postgres -d postgres`,
          },
        ],
      },
      {
        title: "Enable pg_stat_statements extension",
        description:
          "pg_stat_statements is the core extension for QAN (agent type `qan-postgresql-pgstatements`). It must be loaded in shared_preload_libraries before the extension can be created.",
        warning: isCloudProvider
          ? "On RDS/Aurora/CloudSQL, set shared_preload_libraries in the cloud console parameter group, then reboot."
          : "Requires PostgreSQL restart after changing shared_preload_libraries.",
        snippets: [
          {
            label: "postgresql.conf",
            language: "text",
            code: `# Add to postgresql.conf (requires restart):
shared_preload_libraries = 'pg_stat_statements'
pg_stat_statements.max = 10000
pg_stat_statements.track = 'all'           # 'all' catches queries inside functions; 'top' misses them
track_activity_query_size = 4096
track_io_timing = on                       # populates blk_read_time / blk_write_time (superuser on PG13)

# Then restart PostgreSQL:
# sudo systemctl restart postgresql`,
          },
          ...(isCloudProvider
            ? [
                {
                  label: "Cloud Parameter Group",
                  language: "text",
                  code: `# AWS RDS/Aurora Parameter Group:
shared_preload_libraries = pg_stat_statements
pg_stat_statements.track = all
track_io_timing = 1

# Apply parameter group -> Reboot instance.`,
                },
              ]
            : []),
        ],
      },
      {
        title: "Create the extension and monitoring role",
        description:
          "After restart, create the extension in each database you want to monitor, then create a dedicated monitoring role.",
        snippets: [
          {
            label: "SQL",
            language: "sql",
            code: `-- Create extension (run in each monitored database)
\\connect ${dbName}
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;

-- Create monitoring role
CREATE ROLE tfo_monitor WITH LOGIN PASSWORD '<STRONG_PASSWORD>';

-- PG 15+: grant the predefined role
GRANT pg_read_all_stats TO tfo_monitor;
GRANT pg_stat_scan_tables TO tfo_monitor;

-- PG 13/14: explicit grants instead
-- GRANT SELECT ON pg_stat_statements TO tfo_monitor;
-- GRANT SELECT ON pg_stat_activity TO tfo_monitor;

-- Allow connection to the database
GRANT CONNECT ON DATABASE ${dbName} TO tfo_monitor;
GRANT USAGE ON SCHEMA public TO tfo_monitor;`,
          },
        ],
      },
      {
        title: "Enable statement timing (recommended)",
        description:
          "Track exact execution time per statement for more accurate latency data in QAN. `track_io_timing=on` populates block read/write times that the LLM root-cause analysis uses.",
        snippets: [
          {
            label: "SQL",
            language: "sql",
            code: `-- Enable per-statement timing at the database level
ALTER DATABASE ${dbName} SET track_activities = 'on';
ALTER DATABASE ${dbName} SET track_counts = 'on';
ALTER DATABASE ${dbName} SET track_io_timing = 'on';

-- For pg_stat_statements to track all statements including utility
ALTER DATABASE ${dbName} SET pg_stat_statements.track = 'all';

-- Reload config
SELECT pg_reload_conf();`,
          },
        ],
      },
      {
        title: "Wire the instance in the agent (one per database)",
        description: `Because the agent filters by \`current_database()\`, list one instance block per database you want QAN for, even if they share the same host.`,
        snippets: [
          {
            label: "tfo-agent.yaml",
            language: "yaml",
            code: `postgresql:
  enabled: true
  query_interval: 60s
  collect_pg_stat_statements: true
  top_queries_limit: 200
  instances:
    - name: "${instance.name || "pg-primary"}"
      host: "${host}"
      port: ${port}
      user: "tfo_monitor"
      password: "\${PG_PASSWORD}"
      dbname: "${dbName}"
      sslmode: "${isCloudProvider ? "require" : "prefer"}"
      tags:
        env: "production"
        # For Aurora/RDS PG, also enable Performance Insights enrichment
        # pi_identifier: "db-XXXXXXXXXXXXXXXXXXXXXXXX"
        # pi_metric_queries: true`,
          },
        ],
      },
      {
        title: "Verify QAN Data Collection",
        description:
          "Confirm the monitoring role can see query statistics.",
        snippets: [
          {
            label: "Verification Queries",
            language: "sql",
            code: `-- Connect as the monitoring role
-- psql -h ${host} -p ${port} -U tfo_monitor -d ${dbName}

-- Should return query statistics:
SELECT query, calls, total_exec_time, mean_exec_time, rows
  FROM pg_stat_statements
  ORDER BY total_exec_time DESC
  LIMIT 10;

-- Active queries:
SELECT pid, state, query, query_start
  FROM pg_stat_activity
  WHERE state IS NOT NULL;`,
          },
        ],
      },
    ],
  };
};
