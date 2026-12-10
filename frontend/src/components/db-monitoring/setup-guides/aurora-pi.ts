import type { GuideBuilder } from "./types";

export const buildAuroraPiGuide: GuideBuilder = ({ instance }) => {
  const isPostgres = instance.type === "aurora-postgresql";

  return {
    intro: `Aurora ${isPostgres ? "PostgreSQL" : "MySQL"} clusters can be monitored entirely through Performance Insights (agent type \`qan-aurora-pi\`), without needing \`pg_stat_statements\`/${isPostgres ? "" : " the slow query log,"} or even direct database access from the agent host. This is the recommended path when you cannot run an agent inside the VPC.`,
    steps: [
      {
        title: "Enable Performance Insights on the cluster",
        description: `PI can be enabled at create time or by modifying the cluster.`,
        snippets: [
          {
            label: "AWS CLI",
            language: "bash",
            code: `aws rds modify-db-cluster \\
  --db-cluster-identifier ${instance.name || "tf-prod-aurora"} \\
  --enable-performance-insights \\
  --performance-insights-retention-period 7 \\
  --apply-immediately

# Wait for the cluster to be available, then verify:
aws rds describe-db-clusters \\
  --db-cluster-identifier ${instance.name || "tf-prod-aurora"} \\
  --query 'DBClusters[0].PerformanceInsightsEnabled'`,
          },
        ],
      },
      {
        title: "Create the IAM policy",
        description: `The agent needs PI read access scoped to the cluster ARN.`,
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
      "Resource": "arn:aws:rds:<region>:<account>:cluster:${instance.name || "tf-prod-aurora"}"
    },
    {
      "Effect": "Allow",
      "Action": ["rds:DescribeDBClusters", "rds:DescribeDBInstances"],
      "Resource": "*"
    }
  ]
}`,
          },
        ],
      },
      {
        title: "Create an IAM user for the agent",
        description: `Use a least-privilege IAM user; do not reuse a human's AWS credentials.`,
        snippets: [
          {
            label: "AWS CLI",
            language: "bash",
            code: `aws iam create-user --user-name tfo-aurora-monitor
aws iam put-user-policy \\
  --user-name tfo-aurora-monitor \\
  --policy-name TelemetryFlowAuroraPI \\
  --policy-document file://policy.json
aws iam create-access-key --user-name tfo-aurora-monitor`,
          },
        ],
      },
      {
        title: "Wire the cluster in the agent",
        description: `Use the \`aurora\` collector block. The agent does not need direct DB access; only the AWS API is used.`,
        snippets: [
          {
            label: "tfo-agent.yaml",
            language: "yaml",
            code: `aurora:
  enabled: true
  query_interval: 60s
  aws_region: "\${AWS_REGION}"
  aws_access_key_id: "\${AWS_ACCESS_KEY_ID}"
  aws_secret_access_key: "\${AWS_SECRET_ACCESS_KEY}"
  instances:
    - name: "${instance.name || "aurora-cluster"}"
      cluster_id: "${instance.name || "tf-prod-aurora"}"
      engine: "${isPostgres ? "postgresql" : "mysql"}"
      tags:
        env: "production"`,
          },
        ],
      },
      {
        title: "Verify PI access",
        description: `Confirm the IAM user can read top SQL by AAS.`,
        snippets: [
          {
            label: "Bash",
            language: "bash",
            code: `aws pi get-resource-metrics \\
  --service-type RDS \\
  --identifier ${instance.name || "tf-prod-aurora"} \\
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
