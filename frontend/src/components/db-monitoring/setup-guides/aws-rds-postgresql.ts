import type { GuideBuilder } from "./types";

export const buildAwsRdsPostgresqlGuide: GuideBuilder = ({ instance, dbTypeLabel }) => {
  const host = instance.host;
  const port = instance.port || 5432;
  const dbName = instance.databaseName || "postgres";
  const isAurora = instance.type === "aurora-postgresql" || instance.provider === "aws-aurora";

  return {
    intro: `For ${dbTypeLabel}, the agent uses \`pg_stat_statements\` as the primary QAN source (agent type \`qan-rds-postgresql-pgstatements\`) and additionally scrapes Performance Insights via the AWS API to enrich \`db_specific\` with average active sessions (AAS) per query. ${isAurora ? "For Aurora PostgreSQL, Performance Insights is the only QAN source if you cannot install pg_stat_statements." : ""}`,
    steps: [
      {
        title: "Set the parameter group",
        description: `RDS requires shared_preload_libraries to be set in the DB parameter group (a static parameter, so a reboot is required).`,
        warning: `Use a custom parameter group, not the default group, so changes are versioned.`,
        snippets: [
          {
            label: "Parameter Group settings",
            language: "text",
            code: `shared_preload_libraries = pg_stat_statements      (static; requires reboot)
pg_stat_statements.track   = all
track_io_timing            = 1
track_activity_query_size  = 4096
log_min_duration_statement = 1000     # ms; supplements PI`,
          },
        ],
      },
      {
        title: "Install the extension and create the monitoring role",
        description: `After reboot, run these in each database you want QAN for.`,
        snippets: [
          {
            label: "SQL",
            language: "sql",
            code: `\\connect ${dbName}
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;

CREATE ROLE tfo_monitor WITH LOGIN PASSWORD '<STRONG_PASSWORD>';
GRANT pg_read_all_stats TO tfo_monitor;
GRANT CONNECT ON DATABASE ${dbName} TO tfo_monitor;
GRANT USAGE ON SCHEMA public TO tfo_monitor;`,
          },
        ],
      },
      {
        title: "Enable Performance Insights",
        description: `Enable PI from the AWS Console or CLI. The agent will pull \`pi:GetResourceMetrics\` and \`pi:DescribeDimensionKeys\` using the AWS API key.`,
        snippets: [
          {
            label: "AWS CLI",
            language: "bash",
            code: `aws rds modify-db-instance \\
  --db-instance-identifier ${instance.name || "rds-pg-prod"} \\
  --enable-performance-insights \\
  --performance-insights-retention-period 7 \\
  --performance-insights-kms-key-id alias/aws/rds \\
  --apply-immediately`,
          },
        ],
      },
      {
        title: "Create the IAM policy for PI access",
        description: `The agent needs \`pi:GetResourceMetrics\` and \`pi:DescribeDimensionKeys\` on the RDS instance ARN.`,
        snippets: [
          {
            label: "IAM Policy JSON",
            language: "json",
            code: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "pi:GetResourceMetrics",
        "pi:DescribeDimensionKeys"
      ],
      "Resource": "arn:aws:rds:<region>:<account>:db:${instance.name || "rds-pg-prod"}"
    }
  ]
}`,
          },
        ],
      },
      {
        title: "Wire the instance in the agent",
        description: `Set both the PostgreSQL connection details and the Performance Insights identifier.`,
        snippets: [
          {
            label: "tfo-agent.yaml",
            language: "yaml",
            code: `rds_postgresql:
  enabled: true
  query_interval: 60s
  top_queries_limit: 200
  aws_region: "\${AWS_REGION}"
  aws_access_key_id: "\${AWS_ACCESS_KEY_ID}"
  aws_secret_access_key: "\${AWS_SECRET_ACCESS_KEY}"
  instances:
    - name: "${instance.name || "rds-pg-prod"}"
      host: "${host}"
      port: ${port}
      user: "tfo_monitor"
      password: "\${PG_PASSWORD}"
      dbname: "${dbName}"
      sslmode: "require"
      pi_identifier: "db-XXXXXXXXXXXXXXXXXXXXXXXX"   # RDS DB instance ID
      pi_metric_queries: true                          # enable PI enrichment
      tags:
        env: "production"`,
          },
        ],
      },
      {
        title: "Verify QAN Data Collection",
        description: `Check both pg_stat_statements and the PI API.`,
        snippets: [
          {
            label: "Verification",
            language: "bash",
            code: `# pg_stat_statements
psql -h ${host} -p ${port} -U tfo_monitor -d ${dbName} -c \\
  "SELECT query, calls, total_exec_time FROM pg_stat_statements ORDER BY total_exec_time DESC LIMIT 5;"

# Performance Insights
aws pi get-resource-metrics \\
  --service-type RDS \\
  --identifier db-XXXXXXXXXXXXXXXXXXXXXXXX \\
  --metric-queries '[{Metric:"db.load.avg",GroupBy:{Group:"db.sql",Limit:10}}]' \\
  --start-time $(date -u -d '1 hour ago' +%Y-%m-%dT%H:%M:%SZ) \\
  --end-time $(date -u +%Y-%m-%dT%H:%M:%SZ) \\
  --period 60`,
          },
        ],
      },
    ],
  };
};
