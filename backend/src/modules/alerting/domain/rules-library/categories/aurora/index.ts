/**
 * AWS RDS Aurora Alert Rules
 * Based on AWS CloudWatch RDS/Aurora metrics
 * @see https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/Aurora.Monitoring.html
 */

import {
  AlertRuleTemplate,
  AlertRuleCategory,
  RuleCategory,
  DefaultDurations,
} from "../../types";
import { AlertRuleBuilder, ConditionBuilder } from "../../utils";

export const AuroraCategory: AlertRuleCategory = {
  metadata: {
    id: RuleCategory.AURORA,
    name: "AWS RDS Aurora",
    description:
      "Monitor AWS RDS Aurora cluster health, capacity, replication, and performance via CloudWatch metrics",
    icon: "simple-icons:amazonrds",
    exporter: "cloudwatch-exporter",
    documentationUrl:
      "https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/Aurora.Monitoring.html",
    ruleCount: 9,
  },
  groups: [
    {
      id: "availability",
      name: "Availability",
      description: "Aurora instance availability and health",
      rules: [],
    },
    {
      id: "saturation",
      name: "Saturation",
      description: "CPU, memory, connections, and capacity",
      rules: [],
    },
    {
      id: "replication",
      name: "Replication",
      description: "Aurora replica lag and consistency",
      rules: [],
    },
    {
      id: "storage",
      name: "Storage & Performance",
      description: "Volume usage, latency, and deadlocks",
      rules: [],
    },
  ],
};

export const AuroraRules: AlertRuleTemplate[] = [
  // ==================== AVAILABILITY ====================
  AlertRuleBuilder.create("aurora-instance-down")
    .name("Aurora Instance Down")
    .description("Aurora instance engine uptime reset — instance restarted or unreachable")
    .category(RuleCategory.AURORA, "availability")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("aws_rds_engine_uptime_average")
        .last()
        .lt(60)
        .duration(DefaultDurations.SHORT)
        .build(),
    )
    .labels({ component: "aurora", type: "availability" })
    .annotations({
      summary: "Aurora instance is down or recently restarted",
      description:
        "Aurora instance {{ $labels.dbinstance_identifier }} engine uptime is {{ $value }}s — instance restarted or unreachable",
    })
    .promql("aws_rds_engine_uptime_average < 60")
    .source("aws-cloudwatch", "https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/")
    .build(),

  // ==================== SATURATION ====================
  AlertRuleBuilder.create("aurora-high-cpu")
    .name("Aurora High CPU Utilization")
    .description("Aurora instance CPU utilization is high")
    .category(RuleCategory.AURORA, "saturation")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("aws_rds_cpuutilization_average")
        .avg()
        .gt(85)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "aurora", type: "cpu" })
    .annotations({
      summary: "Aurora CPU utilization is high",
      description:
        "Aurora instance {{ $labels.dbinstance_identifier }} CPU is {{ $value }}% (>85%) for 5 minutes",
    })
    .promql("aws_rds_cpuutilization_average > 85")
    .source("aws-cloudwatch", "https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/")
    .build(),

  AlertRuleBuilder.create("aurora-low-freeable-memory")
    .name("Aurora Low Freeable Memory")
    .description("Aurora instance freeable memory is critically low")
    .category(RuleCategory.AURORA, "saturation")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("aws_rds_freeable_memory_average")
        .avg()
        .lt(268435456)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "aurora", type: "memory" })
    .annotations({
      summary: "Aurora freeable memory is low",
      description:
        "Aurora instance {{ $labels.dbinstance_identifier }} freeable memory is {{ $value | humanize1024 }} (<256MB)",
    })
    .promql("aws_rds_freeable_memory_average < 268435456")
    .source("aws-cloudwatch", "https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/")
    .build(),

  AlertRuleBuilder.create("aurora-high-connections")
    .name("Aurora High Database Connections")
    .description("Aurora database connection count is high")
    .category(RuleCategory.AURORA, "saturation")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("aws_rds_database_connections_average")
        .avg()
        .gt(80)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "aurora", type: "connections" })
    .annotations({
      summary: "Aurora connection usage is high",
      description:
        "Aurora instance {{ $labels.dbinstance_identifier }} has {{ $value }}% of max connections in use",
    })
    .promql("aws_rds_database_connections_average > 80")
    .source("aws-cloudwatch", "https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/")
    .build(),

  AlertRuleBuilder.create("aurora-serverless-capacity-max")
    .name("Aurora Serverless Capacity Near Maximum")
    .description("Aurora Serverless v2 ACU capacity is near the configured maximum")
    .category(RuleCategory.AURORA, "saturation")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("aws_rds_serverless_database_capacity_average")
        .avg()
        .gt(90)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "aurora", type: "capacity" })
    .annotations({
      summary: "Aurora Serverless capacity near maximum",
      description:
        "Aurora Serverless {{ $labels.dbinstance_identifier }} is using {{ $value }}% of max ACU capacity",
    })
    .promql("(aws_rds_serverless_database_capacity_average / aws_rds_serverless_database_capacity_maximum) * 100 > 90")
    .source("aws-cloudwatch", "https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/")
    .build(),

  // ==================== REPLICATION ====================
  AlertRuleBuilder.create("aurora-high-replica-lag")
    .name("Aurora High Replica Lag")
    .description("Aurora replica lag is high")
    .category(RuleCategory.AURORA, "replication")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("aws_rds_aurora_replica_lag_average")
        .avg()
        .gt(1000)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "aurora", type: "replication" })
    .annotations({
      summary: "Aurora replica lag is high",
      description:
        "Aurora replica {{ $labels.dbinstance_identifier }} lag is {{ $value }}ms (>1000ms)",
    })
    .promql("aws_rds_aurora_replica_lag_average > 1000")
    .source("aws-cloudwatch", "https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/")
    .build(),

  // ==================== STORAGE & PERFORMANCE ====================
  AlertRuleBuilder.create("aurora-high-volume-usage")
    .name("Aurora High Volume Usage")
    .description("Aurora cluster volume storage usage is high")
    .category(RuleCategory.AURORA, "storage")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("aws_rds_volume_bytes_used_average")
        .last()
        .gt(85)
        .duration(DefaultDurations.LONG)
        .build(),
    )
    .labels({ component: "aurora", type: "storage" })
    .annotations({
      summary: "Aurora volume usage is high",
      description:
        "Aurora cluster {{ $labels.dbcluster_identifier }} volume usage is {{ $value }}% (>85%)",
    })
    .promql("(aws_rds_volume_bytes_used_average / aws_rds_volume_bytes_limit) * 100 > 85")
    .source("aws-cloudwatch", "https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/")
    .build(),

  AlertRuleBuilder.create("aurora-high-read-write-latency")
    .name("Aurora High Read/Write Latency")
    .description("Aurora read or write latency is high")
    .category(RuleCategory.AURORA, "storage")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("aws_rds_read_latency_average")
        .avg()
        .gt(0.05)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "aurora", type: "latency" })
    .annotations({
      summary: "Aurora read/write latency is high",
      description:
        "Aurora instance {{ $labels.dbinstance_identifier }} read latency is {{ $value }}s (>50ms)",
    })
    .promql("aws_rds_read_latency_average > 0.05 or aws_rds_write_latency_average > 0.05")
    .source("aws-cloudwatch", "https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/")
    .build(),

  AlertRuleBuilder.create("aurora-high-deadlocks")
    .name("Aurora High Deadlocks")
    .description("Aurora is experiencing a high rate of deadlocks")
    .category(RuleCategory.AURORA, "storage")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("aws_rds_deadlocks_average")
        .rate()
        .gt(1)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "aurora", type: "contention" })
    .annotations({
      summary: "Aurora deadlock rate is high",
      description:
        "Aurora instance {{ $labels.dbinstance_identifier }} deadlock rate is {{ $value }}/s",
    })
    .promql("rate(aws_rds_deadlocks_average[5m]) > 1")
    .source("aws-cloudwatch", "https://docs.aws.amazon.com/AmazonRDS/latest/AuroraUserGuide/")
    .build(),
];

AuroraCategory.groups.forEach((group) => {
  group.rules = AuroraRules.filter((rule) => rule.subcategory === group.id);
});
