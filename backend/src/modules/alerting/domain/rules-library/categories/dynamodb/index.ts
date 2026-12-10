/**
 * Amazon DynamoDB Alert Rules
 * Based on AWS CloudWatch DynamoDB metrics
 * @see https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/monitoring-cloudwatch.html
 */

import {
  AlertRuleTemplate,
  AlertRuleCategory,
  RuleCategory,
  DefaultDurations,
} from "../../types";
import { AlertRuleBuilder, ConditionBuilder } from "../../utils";

export const DynamoDBCategory: AlertRuleCategory = {
  metadata: {
    id: RuleCategory.DYNAMODB,
    name: "Amazon DynamoDB",
    description:
      "Monitor Amazon DynamoDB throttling, capacity consumption, latency, and errors",
    icon: "simple-icons:amazondynamodb",
    exporter: "cloudwatch_exporter",
    documentationUrl:
      "https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/monitoring-cloudwatch.html",
    ruleCount: 9,
  },
  groups: [
    {
      id: "throttling",
      name: "Throttling",
      description: "Throttled requests and events",
      rules: [],
    },
    {
      id: "capacity",
      name: "Capacity",
      description: "Consumed read/write capacity units",
      rules: [],
    },
    {
      id: "errors",
      name: "Errors & Latency",
      description: "System/user errors and request latency",
      rules: [],
    },
  ],
};

export const DynamoDBRules: AlertRuleTemplate[] = [
  // ==================== THROTTLING ====================
  AlertRuleBuilder.create("dynamodb-throttled-requests")
    .name("DynamoDB Throttled Requests")
    .description("DynamoDB is throttling requests")
    .category(RuleCategory.DYNAMODB, "throttling")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("aws_dynamodb_throttled_requests_sum")
        .sum()
        .gt(0)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "dynamodb", type: "throttling" })
    .annotations({
      summary: "DynamoDB throttled requests detected",
      description:
        "DynamoDB table {{ $labels.table_name }} throttled {{ $value }} requests in the window",
    })
    .promql("sum by (table_name) (aws_dynamodb_throttled_requests_sum) > 0")
    .source("cloudwatch_exporter", "https://github.com/prometheus/cloudwatch_exporter")
    .build(),

  AlertRuleBuilder.create("dynamodb-read-throttle-events")
    .name("DynamoDB Read Throttle Events")
    .description("DynamoDB read requests are being throttled")
    .category(RuleCategory.DYNAMODB, "throttling")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("aws_dynamodb_read_throttle_events_sum")
        .sum()
        .gt(0)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "dynamodb", type: "read-throttle" })
    .annotations({
      summary: "DynamoDB read throttle events detected",
      description:
        "DynamoDB table {{ $labels.table_name }} had {{ $value }} read throttle events — consider raising read capacity",
    })
    .promql("sum by (table_name) (aws_dynamodb_read_throttle_events_sum) > 0")
    .source("cloudwatch_exporter", "https://github.com/prometheus/cloudwatch_exporter")
    .build(),

  AlertRuleBuilder.create("dynamodb-write-throttle-events")
    .name("DynamoDB Write Throttle Events")
    .description("DynamoDB write requests are being throttled")
    .category(RuleCategory.DYNAMODB, "throttling")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("aws_dynamodb_write_throttle_events_sum")
        .sum()
        .gt(0)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "dynamodb", type: "write-throttle" })
    .annotations({
      summary: "DynamoDB write throttle events detected",
      description:
        "DynamoDB table {{ $labels.table_name }} had {{ $value }} write throttle events — consider raising write capacity",
    })
    .promql("sum by (table_name) (aws_dynamodb_write_throttle_events_sum) > 0")
    .source("cloudwatch_exporter", "https://github.com/prometheus/cloudwatch_exporter")
    .build(),

  // ==================== CAPACITY ====================
  AlertRuleBuilder.create("dynamodb-high-consumed-read-capacity")
    .name("DynamoDB High Consumed Read Capacity")
    .description("DynamoDB consumed read capacity is near the provisioned limit")
    .category(RuleCategory.DYNAMODB, "capacity")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("aws_dynamodb_consumed_read_capacity_units_percent")
        .avg()
        .gt(80)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "dynamodb", type: "read-capacity" })
    .annotations({
      summary: "DynamoDB consumed read capacity is high",
      description:
        "DynamoDB table {{ $labels.table_name }} is consuming {{ $value }}% of provisioned read capacity",
    })
    .promql(
      "aws_dynamodb_consumed_read_capacity_units_sum / aws_dynamodb_provisioned_read_capacity_units_average * 100 > 80",
    )
    .source("cloudwatch_exporter", "https://github.com/prometheus/cloudwatch_exporter")
    .build(),

  AlertRuleBuilder.create("dynamodb-high-consumed-write-capacity")
    .name("DynamoDB High Consumed Write Capacity")
    .description("DynamoDB consumed write capacity is near the provisioned limit")
    .category(RuleCategory.DYNAMODB, "capacity")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("aws_dynamodb_consumed_write_capacity_units_percent")
        .avg()
        .gt(80)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "dynamodb", type: "write-capacity" })
    .annotations({
      summary: "DynamoDB consumed write capacity is high",
      description:
        "DynamoDB table {{ $labels.table_name }} is consuming {{ $value }}% of provisioned write capacity",
    })
    .promql(
      "aws_dynamodb_consumed_write_capacity_units_sum / aws_dynamodb_provisioned_write_capacity_units_average * 100 > 80",
    )
    .source("cloudwatch_exporter", "https://github.com/prometheus/cloudwatch_exporter")
    .build(),

  // ==================== ERRORS & LATENCY ====================
  AlertRuleBuilder.create("dynamodb-high-request-latency")
    .name("DynamoDB High Request Latency")
    .description("DynamoDB successful request latency is high")
    .category(RuleCategory.DYNAMODB, "errors")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("aws_dynamodb_successful_request_latency_average")
        .avg()
        .gt(100)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "dynamodb", type: "latency" })
    .annotations({
      summary: "DynamoDB request latency is high",
      description:
        "DynamoDB table {{ $labels.table_name }} {{ $labels.operation }} latency is {{ $value }}ms",
    })
    .promql("aws_dynamodb_successful_request_latency_average > 100")
    .source("cloudwatch_exporter", "https://github.com/prometheus/cloudwatch_exporter")
    .build(),

  AlertRuleBuilder.create("dynamodb-system-errors")
    .name("DynamoDB System Errors")
    .description("DynamoDB is returning 5xx system errors")
    .category(RuleCategory.DYNAMODB, "errors")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("aws_dynamodb_system_errors_sum")
        .sum()
        .gt(0)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "dynamodb", type: "system-errors" })
    .annotations({
      summary: "DynamoDB system errors detected",
      description:
        "DynamoDB table {{ $labels.table_name }} returned {{ $value }} system (5xx) errors",
    })
    .promql("sum by (table_name) (aws_dynamodb_system_errors_sum) > 0")
    .source("cloudwatch_exporter", "https://github.com/prometheus/cloudwatch_exporter")
    .build(),

  AlertRuleBuilder.create("dynamodb-user-errors")
    .name("DynamoDB User Errors")
    .description("DynamoDB is returning 4xx user errors at a high rate")
    .category(RuleCategory.DYNAMODB, "errors")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("aws_dynamodb_user_errors_sum")
        .rate()
        .gt(1)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "dynamodb", type: "user-errors" })
    .annotations({
      summary: "DynamoDB user errors are elevated",
      description:
        "DynamoDB table {{ $labels.table_name }} is returning {{ $value }} user (4xx) errors/s",
    })
    .promql("sum by (table_name) (rate(aws_dynamodb_user_errors_sum[5m])) > 1")
    .source("cloudwatch_exporter", "https://github.com/prometheus/cloudwatch_exporter")
    .build(),

  AlertRuleBuilder.create("dynamodb-conditional-check-failures")
    .name("DynamoDB Conditional Check Failures")
    .description("DynamoDB conditional write checks are failing frequently")
    .category(RuleCategory.DYNAMODB, "errors")
    .severity("info")
    .condition(
      ConditionBuilder.create()
        .metric("aws_dynamodb_conditional_check_failed_requests_sum")
        .rate()
        .gt(5)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "dynamodb", type: "conditional-check" })
    .annotations({
      summary: "DynamoDB conditional check failures are high",
      description:
        "DynamoDB table {{ $labels.table_name }} conditional check failures are {{ $value }}/s",
    })
    .promql(
      "sum by (table_name) (rate(aws_dynamodb_conditional_check_failed_requests_sum[5m])) > 5",
    )
    .source("cloudwatch_exporter", "https://github.com/prometheus/cloudwatch_exporter")
    .build(),
];

// Update category with rules
DynamoDBCategory.groups.forEach((group) => {
  group.rules = DynamoDBRules.filter((rule) => rule.subcategory === group.id);
});
