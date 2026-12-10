import type { GuideBuilder } from "./types";

export const buildMssqlGuide: GuideBuilder = ({ instance, dbTypeLabel }) => {
  const host = instance.host;
  const port = instance.port || 1433;
  const dbName = instance.databaseName || "master";

  const isAzureSql =
    instance.provider === "azure-sql" || instance.provider === "azure-managed-instance";
  const isAzureSqlDb = instance.provider === "azure-sql";

  return {
    intro: `To enable QAN on ${dbTypeLabel}, TelemetryFlow reads from \`sys.dm_exec_query_stats\` (agent type \`qan-mssql-querystats\`). For plan-regression detection and per-query history, also enable Query Store per database. ${isAzureSqlDb ? "On Azure SQL Database, use the `##MS_ServerStateReader##` fixed role instead of server-scoped grants." : ""}`,
    steps: [
      {
        title: "Connect as sa / admin",
        description: "Connect using SQL Server Management Studio or sqlcmd.",
        snippets: [
          {
            label: "sqlcmd",
            language: "bash",
            code: `sqlcmd -S ${host},${port} -U sa -P '<password>'`,
          },
        ],
      },
      {
        title: "Create monitoring login",
        description: `Create a SQL login with VIEW SERVER STATE for DMV access.${
          isAzureSqlDb ? " On Azure SQL Database, use the database-level fixed role instead." : ""
        }`,
        snippets: [
          {
            label: "T-SQL",
            language: "sql",
            code: isAzureSqlDb
              ? `-- Azure SQL Database (no server-scoped roles)
USE [${dbName}];
CREATE USER tfo_monitor WITH PASSWORD = '<STRONG_PASSWORD>';
ALTER ROLE db_datareader ADD MEMBER tfo_monitor;

-- Grant fixed-database role that can read DMVs
-- (apply in master and in each monitored user database)
USE [master];
CREATE USER tfo_monitor FOR LOGIN tfo_monitor;
ALTER ROLE [##MS_ServerStateReader##] ADD MEMBER tfo_monitor;
GO`
              : `-- Create monitoring login (SQL Server / Managed Instance / RDS)
CREATE LOGIN tfo_monitor WITH PASSWORD = '<STRONG_PASSWORD>';
GO

-- Grant access to the monitored database
USE [${dbName}];
CREATE USER tfo_monitor FOR LOGIN tfo_monitor;
ALTER ROLE db_datareader ADD MEMBER tfo_monitor;
GO

-- Grant VIEW SERVER STATE for DMV access (QAN)
USE master;
GRANT VIEW SERVER STATE TO tfo_monitor;
GO

-- Grant VIEW ANY DEFINITION (for query text)
GRANT VIEW ANY DEFINITION TO tfo_monitor;
GO`,
          },
        ],
      },
      {
        title: "Enable Query Store (recommended)",
        description:
          "Query Store is the modern way to capture query performance in SQL Server. Enable it per database.",
        snippets: [
          {
            label: "T-SQL",
            language: "sql",
            code: `USE [${dbName}];
ALTER DATABASE CURRENT SET QUERY_STORE = ON;
ALTER DATABASE CURRENT SET QUERY_STORE (
    OPERATION_MODE = READ_WRITE,
    CLEANUP_POLICY = (STALE_QUERY_THRESHOLD_DAYS = 7),
    DATA_FLUSH_INTERVAL_SECONDS = 60,
    INTERVAL_LENGTH_MINUTES = 1,
    MAX_STORAGE_SIZE_MB = 100,
    QUERY_CAPTURE_MODE = 'ALL'
);
GO

-- Verify
SELECT desired_state_desc FROM sys.database_query_store_options;`,
          },
        ],
      },
      {
        title: "Wire the instance in the agent",
        description: `Set \`collect_query_store: true\` to enrich QAN data with Query Store plan-regression info.`,
        snippets: [
          {
            label: "tfo-agent.yaml",
            language: "yaml",
            code: `mssql:
  enabled: true
  metrics_interval: 15s
  query_interval: 60s            # QAN cadence
  index_interval: 300s
  top_queries_limit: 50          # default 50; raise for dense workloads
  collect_query_store: true
  instances:
    - name: "${instance.name || "mssql-prod"}"
      host: "${host}"
      port: ${port}
      auth_type: "sql_server"
      username: "tfo_monitor"
      password: "\${MSSQL_PASSWORD}"
      database: "${dbName}"
      encrypt: "true"
      trust_server_certificate: ${isAzureSql ? "false" : "true"}
      tags:
        env: "production"
        ${isAzureSql ? `edition: "azure-sqldb"` : `edition: "enterprise"`}`,
          },
        ],
      },
      {
        title: "Verify QAN Data Collection",
        description:
          "Confirm the monitoring login can read query statistics.",
        snippets: [
          {
            label: "Verification",
            language: "sql",
            code: `-- Connect as monitoring user
-- sqlcmd -S ${host},${port} -U tfo_monitor -P '<password>'

-- Top queries by total CPU time
SELECT TOP 10
    qs.total_worker_time / 1000 AS total_cpu_ms,
    qs.execution_count,
    qs.total_logical_reads,
    SUBSTRING(st.text, 1, 200) AS query_text
FROM sys.dm_exec_query_stats qs
CROSS APPLY sys.dm_exec_sql_text(qs.sql_handle) st
ORDER BY qs.total_worker_time DESC;`,
          },
        ],
      },
    ],
  };
};
