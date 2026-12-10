import type { GuideBuilder } from "./types";

export const buildDynamodbGuide: GuideBuilder = () => {
  return {
    intro: `DynamoDB uses AWS IAM for authentication, not database-level users. TelemetryFlow connects via AWS API using IAM credentials with read access to CloudWatch metrics and DynamoDB tables. DynamoDB has no QAN source — instead the platform surfaces consumed capacity, throttling, and hot-partition metrics.`,
    steps: [
      {
        title: "Create IAM Policy",
        description:
          "Create an IAM policy that grants read access to DynamoDB tables and CloudWatch metrics.",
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
        "dynamodb:DescribeTable",
        "dynamodb:ListTables",
        "dynamodb:Scan",
        "dynamodb:Query",
        "dynamodb:GetItem",
        "dynamodb:BatchGetItem"
      ],
      "Resource": "*"
    },
    {
      "Effect": "Allow",
      "Action": [
        "cloudwatch:GetMetricStatistics",
        "cloudwatch:GetMetricData",
        "cloudwatch:ListMetrics"
      ],
      "Resource": "*"
    }
  ]
}`,
          },
        ],
      },
      {
        title: "Create IAM User or Role",
        description:
          "Create an IAM user (or role) with the policy attached, then use its access key in TelemetryFlow.",
        snippets: [
          {
            label: "AWS CLI",
            language: "bash",
            code: `# Create IAM user
aws iam create-user --user-name tfo-monitor

# Attach policy
aws iam put-user-policy \\
  --user-name tfo-monitor \\
  --policy-name TelemetryFlowDynamoDB \\
  --policy-document file://policy.json

# Create access key
aws iam create-access-key --user-name tfo-monitor`,
          },
        ],
      },
      {
        title: "Configure in TelemetryFlow",
        description:
          "Use the Access Key ID and Secret Access Key in the instance connection configuration.",
      },
    ],
  };
};
