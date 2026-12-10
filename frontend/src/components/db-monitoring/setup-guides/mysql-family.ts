import type { GuideBuilder } from "./types";

export const buildMysqlFamilyGuide: GuideBuilder = ({ instance, isCloudProvider, dbTypeLabel }) => {
  const host = instance.host;
  const port = instance.port;

  return {
    intro: `To enable full Query Analytics (QAN) on ${dbTypeLabel}, you need a monitoring user with sufficient privileges to read performance schema data, slow query log, and process lists. Below are the exact SQL commands to run as a root/admin user. The agent reads from \`performance_schema.events_statements_summary_by_digest\` and emits buckets under agent type \`qan-mysql-perfschema\`.`,
    steps: [
      {
        title: "Connect as root / admin",
        description: `Connect to your ${dbTypeLabel} instance using an account with GRANT privilege (typically root, admin, or rdsadmin).`,
        snippets: [
          {
            label: "MySQL CLI",
            language: "bash",
            code: `mysql -h ${host} -P ${port} -u root -p`,
          },
        ],
      },
      {
        title: "Create the monitoring user",
        description:
          "Create a dedicated user for TelemetryFlow. Replace the password with a strong secret.",
        snippets: [
          {
            label: "SQL",
            language: "sql",
            code: `-- Create monitoring user
CREATE USER 'tfo_monitor'@'%' IDENTIFIED BY '<STRONG_PASSWORD>';

-- Grant privileges for metrics collection + QAN
GRANT PROCESS, SELECT, REPLICATION CLIENT, SUPER
  ON *.* TO 'tfo_monitor'@'%';

-- For MySQL 8.0+ without SUPER (use dynamic grants)
-- GRANT PROCESS, SELECT, REPLICATION CLIENT
--   ON *.* TO 'tfo_monitor'@'%';
-- GRANT SYSTEM_VARIABLES_ADMIN ON *.* TO 'tfo_monitor'@'%';${
              isCloudProvider
                ? "\n\n-- NOTE: On RDS/Aurora, omit SUPER (not available).\n-- Use the RDS-specific grants below instead:\n-- GRANT PROCESS, SELECT, REPLICATION CLIENT ON *.* TO 'tfo_monitor'@'%';"
                : ""
            }

FLUSH PRIVILEGES;`,
          },
        ],
      },
      {
        title: "Enable Slow Query Log for QAN",
        description:
          "The slow query log is the primary source for QAN query fingerprinting. Set long_query_time to 0 to capture ALL queries (or a small value like 0.1 to capture slow queries only).",
        warning: isCloudProvider
          ? "On AWS RDS/Aurora, set these via Parameter Group, not SET GLOBAL."
          : undefined,
        snippets: [
          {
            label: "SQL (Self-hosted / Direct)",
            language: "sql",
            code: `-- Enable slow query log
SET GLOBAL slow_query_log = 'ON';
SET GLOBAL long_query_time = 0;       -- 0 = capture all queries
SET GLOBAL log_queries_not_using_indexes = 'ON';
SET GLOBAL slow_query_log_file = '/var/log/mysql/slow.log';

-- Verify
SHOW VARIABLES LIKE 'slow_query_log%';
SHOW VARIABLES LIKE 'long_query_time';`,
          },
          ...(isCloudProvider
            ? [
                {
                  label: "Parameter Group (RDS/Aurora)",
                  language: "text",
                  code: `# Set in AWS RDS Parameter Group (DB Parameter Group):
slow_query_log          = 1
long_query_time         = 0
log_queries_not_using_indexes = 1

# Apply the parameter group, then reboot the instance.`,
                },
              ]
            : []),
        ],
      },
      {
        title: "Enable Performance Schema (required for QAN)",
        description:
          "Performance Schema is the actual QAN data source on MySQL 5.7+. It's enabled by default on most modern deployments, but the digest consumer must be turned on for `events_statements_summary_by_digest` to populate.",
        snippets: [
          {
            label: "SQL",
            language: "sql",
            code: `-- Check if enabled
SHOW VARIABLES LIKE 'performance_schema';             -- must be ON
SHOW VARIABLES LIKE 'performance_schema_digests_size'; -- >= 5000 recommended

-- If OFF, enable in my.cnf / Parameter Group:
-- [mysqld]
-- performance_schema = ON
-- performance_schema_digests_size = 10000

-- Enable key consumers (MySQL 8.0+)
UPDATE performance_schema.setup_consumers
  SET ENABLED = 'YES'
  WHERE NAME IN ('events_statements_summary_by_digest',
                 'statements_digest',
                 'events_statements_history_long');

UPDATE performance_schema.setup_instruments
  SET ENABLED = 'YES', TIMED = 'YES'
  WHERE NAME LIKE '%statement/%';`,
          },
        ],
      },
      {
        title: "Set the db_system tag for variant detection",
        description: `The agent treats MySQL, MariaDB, and Percona as a single collector. Tag the instance with \`db_system\` so the platform bucketises it correctly under the right module page.`,
        snippets: [
          {
            label: "tfo-agent.yaml",
            language: "yaml",
            code: `mysql:
  enabled: true
  query_interval: 60s
  instances:
    - name: "${instance.name || "mysql-primary"}"
      host: "${host}"
      port: ${port}
      username: "tfo_monitor"
      password: "\${MYSQL_PASSWORD}"
      database: ""
      max_open_conns: 3
      tags:
        env: "production"
        # Use one of: mysql | mariadb | percona
        db_system: "${instance.type === "mariadb" || instance.type === "rds-mariadb" ? "mariadb" : instance.type === "percona" ? "percona" : "mysql"}"
        # For Galera / PXC, also tag the role
        # role: "primary"   # or "replica"`,
          },
        ],
      },
      {
        title: "Verify QAN Data Collection",
        description:
          "Confirm the monitoring user can read the performance schema and process list.",
        snippets: [
          {
            label: "Verification Queries",
            language: "sql",
            code: `-- Connect as the monitoring user
-- mysql -h ${host} -P ${port} -u tfo_monitor -p

-- Should return rows:
SELECT * FROM performance_schema.events_statements_summary_by_digest
  LIMIT 5;

SELECT DIGEST_TEXT, COUNT_STAR, SUM_TIMER_WAIT/1000000000000 AS total_sec
  FROM performance_schema.events_statements_summary_by_digest
  WHERE DIGEST_TEXT IS NOT NULL
  ORDER BY SUM_TIMER_WAIT DESC
  LIMIT 10;`,
          },
        ],
      },
    ],
  };
};
