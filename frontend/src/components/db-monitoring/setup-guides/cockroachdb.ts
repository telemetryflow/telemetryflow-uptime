import type { GuideBuilder } from "./types";

export const buildCockroachdbGuide: GuideBuilder = ({ instance }) => {
  const host = instance.host;
  const port = instance.port || 26257;
  const dbName = instance.databaseName || "default";

  return {
    intro: `CockroachDB exposes per-node statement statistics in \`crdb_internal.node_statement_statistics\` out of the box (agent type \`qan-cockroachdb-stmtstats\`). No extension is required. The agent reads from each node separately, so list one instance per node for full cluster coverage — the platform deduplicates by \`fingerprint_id\` when rendering the unified view.`,
    steps: [
      {
        title: "Enable statement statistics (cluster settings)",
        description: `Defaults are ON in CockroachDB v21.2+. Verify and tighten the retention settings so QAN has enough history.`,
        snippets: [
          {
            label: "SQL",
            language: "sql",
            code: `-- Verify SQL statistics are captured
SHOW CLUSTER SETTING sql.stats.statement_details.enabled;        -- should be true
SHOW CLUSTER SETTING sql.stats.statement_details.plan_collection.enabled;

-- Recommended settings for QAN
SET CLUSTER SETTING sql.stats.statement_details.enabled = true;
SET CLUSTER SETTING sql.stats.statement_details.plan_collection.enabled = true;
SET CLUSTER SETTING sql.stats.statement_details.duration_interval = '1m';
SET CLUSTER SETTING sql.stats.memory_limit = '512MiB';`,
          },
        ],
      },
      {
        title: "Create the monitoring user",
        description: `Grant the READER role so the user can read \`crdb_internal\`.`,
        snippets: [
          {
            label: "SQL",
            language: "sql",
            code: `CREATE USER tfo_monitor WITH PASSWORD '<STRONG_PASSWORD>';
GRANT READER ON DATABASE ${dbName} TO tfo_monitor;

-- The crdb_internal schema is readable by users with READER.
-- No further grants required.`,
          },
        ],
      },
      {
        title: "Wire every node in the agent",
        description: `CockroachDB's \`node_statement_statistics\` is per-node. Add one instance per CockroachDB node; all nodes should share the same \`cluster_name\` tag so the platform can group them.`,
        warning: "Use sslmode=require — CockroachDB clusters default to requiring TLS.",
        snippets: [
          {
            label: "tfo-agent.yaml",
            language: "yaml",
            code: `cockroachdb:
  enabled: true
  query_interval: 60s
  top_queries_limit: 200
  instances:
    - name: "${instance.name || "crdb-node-1"}"
      host: "${host}"
      port: ${port}
      user: "tfo_monitor"
      password: "\${CRDB_PASSWORD}"
      database: "${dbName}"
      cluster_name: "production-cluster"
      sslmode: "require"
      tags:
        env: "production"
        cluster: "production-cluster"
    # Add one entry per additional CRDB node
    # - name: "crdb-node-2"
    #   host: "crdb-2.internal"
    #   ...`,
          },
        ],
      },
      {
        title: "Verify QAN Data Collection",
        description: `Confirm the monitoring user sees statement statistics.`,
        snippets: [
          {
            label: "Verification Queries",
            language: "sql",
            code: `-- Connect as monitoring user
-- cockroach sql --host ${host}:${port} --user tfo_monitor --database ${dbName}

-- Should return rows for queries executed on this node:
SELECT fingerprint_id::TEXT, anonymized_query, count, avg_latency, max_latency,
       rows_read, rows_written
  FROM crdb_internal.node_statement_statistics
  ORDER BY avg_latency DESC
  LIMIT 10;`,
          },
        ],
      },
    ],
  };
};
