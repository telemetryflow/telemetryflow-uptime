/**
 * AWS RDS MySQL Alert Rules
 * Based on AWS CloudWatch RDS metrics + MySQL engine signals
 * @see https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/monitoring-cloudwatch.html
 */

import {
  AlertRuleTemplate,
  AlertRuleCategory,
  RuleCategory,
  DefaultDurations,
} from "../../types";
import { AlertRuleBuilder, ConditionBuilder } from "../../utils";

export const RDSMySQLCategory: AlertRuleCategory = {
  metadata: {
    id: RuleCategory.RDS_MYSQL,
    name: "AWS RDS MySQL",
    description:
      "Monitor AWS RDS MySQL instance availability, saturation, storage, and replication via CloudWatch",
    icon: "simple-icons:mysql",
    exporter: "cloudwatch-exporter",
    documentationUrl:
      "https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/monitoring-cloudwatch.html",
    ruleCount: 9,
  },
  groups: [
    {
      id: "availability",
      name: "Availability",
      description: "Instance availability and connections",
      rules: [],
    },
    {
      id: "saturation",
      name: "Saturation",
      description: "CPU, memory, and storage",
      rules: [],
    },
    {
      id: "replication",
      name: "Replication",
      description: "Replica lag and consistency",
      rules: [],
    },
    {
      id: "performance",
      name: "Performance",
      description: "Latency and disk queue",
      rules: [],
    },
  ],
};

export const RDSMySQLRules: AlertRuleTemplate[] = [
  // ==================== AVAILABILITY ====================
  AlertRuleBuilder.create("rds-mysql-instance-down")
    .name("RDS MySQL Instance Down")
    .description("RDS MySQL instance engine uptime reset — restarted or unreachable")
    .category(RuleCategory.RDS_MYSQL, "availability")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("aws_rds_engine_uptime_average")
        .last()
        .lt(60)
        .duration(DefaultDurations.SHORT)
        .build(),
    )
    .labels({ component: "rds-mysql", type: "availability" })
    .annotations({
      summary: "RDS MySQL instance is down or recently restarted",
      description:
        "RDS MySQL {{ $labels.dbinstance_identifier }} engine uptime is {{ $value }}s",
    })
    .promql("aws_rds_engine_uptime_average < 60")
    .source("aws-cloudwatch", "https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/")
    .build(),

  AlertRuleBuilder.create("rds-mysql-high-connections")
    .name("RDS MySQL High Connections")
    .description("RDS MySQL connection usage is high")
    .category(RuleCategory.RDS_MYSQL, "availability")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("aws_rds_database_connections_average")
        .avg()
        .gt(80)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "rds-mysql", type: "connections" })
    .annotations({
      summary: "RDS MySQL connection usage is high",
      description:
        "RDS MySQL {{ $labels.dbinstance_identifier }} is using {{ $value }}% of max connections",
    })
    .promql("aws_rds_database_connections_average > 80")
    .source("aws-cloudwatch", "https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/")
    .build(),

  AlertRuleBuilder.create("rds-mysql-aborted-connections")
    .name("RDS MySQL High Aborted Connections")
    .description("RDS MySQL is experiencing a high rate of aborted connections")
    .category(RuleCategory.RDS_MYSQL, "availability")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("aws_rds_aborted_connections_average")
        .rate()
        .gt(5)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "rds-mysql", type: "connections" })
    .annotations({
      summary: "RDS MySQL aborted connection rate is high",
      description:
        "RDS MySQL {{ $labels.dbinstance_identifier }} aborted connections rate is {{ $value }}/s",
    })
    .promql("rate(aws_rds_aborted_connections_average[5m]) > 5")
    .source("aws-cloudwatch", "https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/")
    .build(),

  // ==================== SATURATION ====================
  AlertRuleBuilder.create("rds-mysql-high-cpu")
    .name("RDS MySQL High CPU Utilization")
    .description("RDS MySQL CPU utilization is high")
    .category(RuleCategory.RDS_MYSQL, "saturation")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("aws_rds_cpuutilization_average")
        .avg()
        .gt(85)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "rds-mysql", type: "cpu" })
    .annotations({
      summary: "RDS MySQL CPU utilization is high",
      description:
        "RDS MySQL {{ $labels.dbinstance_identifier }} CPU is {{ $value }}% (>85%)",
    })
    .promql("aws_rds_cpuutilization_average > 85")
    .source("aws-cloudwatch", "https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/")
    .build(),

  AlertRuleBuilder.create("rds-mysql-low-freeable-memory")
    .name("RDS MySQL Low Freeable Memory")
    .description("RDS MySQL freeable memory is critically low")
    .category(RuleCategory.RDS_MYSQL, "saturation")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("aws_rds_freeable_memory_average")
        .avg()
        .lt(268435456)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "rds-mysql", type: "memory" })
    .annotations({
      summary: "RDS MySQL freeable memory is low",
      description:
        "RDS MySQL {{ $labels.dbinstance_identifier }} freeable memory is {{ $value | humanize1024 }} (<256MB)",
    })
    .promql("aws_rds_freeable_memory_average < 268435456")
    .source("aws-cloudwatch", "https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/")
    .build(),

  AlertRuleBuilder.create("rds-mysql-low-free-storage")
    .name("RDS MySQL Low Free Storage")
    .description("RDS MySQL free storage space is critically low")
    .category(RuleCategory.RDS_MYSQL, "saturation")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("aws_rds_free_storage_space_average")
        .last()
        .lt(10)
        .duration(DefaultDurations.LONG)
        .build(),
    )
    .labels({ component: "rds-mysql", type: "storage" })
    .annotations({
      summary: "RDS MySQL free storage is low",
      description:
        "RDS MySQL {{ $labels.dbinstance_identifier }} free storage is {{ $value }}% remaining (<10%)",
    })
    .promql("(aws_rds_free_storage_space_average / aws_rds_allocated_storage) * 100 < 10")
    .source("aws-cloudwatch", "https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/")
    .build(),

  // ==================== REPLICATION ====================
  AlertRuleBuilder.create("rds-mysql-high-replica-lag")
    .name("RDS MySQL High Replica Lag")
    .description("RDS MySQL read replica lag is high")
    .category(RuleCategory.RDS_MYSQL, "replication")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("aws_rds_replica_lag_average")
        .avg()
        .gt(30)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "rds-mysql", type: "replication" })
    .annotations({
      summary: "RDS MySQL replica lag is high",
      description:
        "RDS MySQL replica {{ $labels.dbinstance_identifier }} lag is {{ $value }}s (>30s)",
    })
    .promql("aws_rds_replica_lag_average > 30")
    .source("aws-cloudwatch", "https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/")
    .build(),

  // ==================== PERFORMANCE ====================
  AlertRuleBuilder.create("rds-mysql-high-latency")
    .name("RDS MySQL High Read/Write Latency")
    .description("RDS MySQL read or write latency is high")
    .category(RuleCategory.RDS_MYSQL, "performance")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("aws_rds_read_latency_average")
        .avg()
        .gt(0.05)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "rds-mysql", type: "latency" })
    .annotations({
      summary: "RDS MySQL latency is high",
      description:
        "RDS MySQL {{ $labels.dbinstance_identifier }} read latency is {{ $value }}s (>50ms)",
    })
    .promql("aws_rds_read_latency_average > 0.05 or aws_rds_write_latency_average > 0.05")
    .source("aws-cloudwatch", "https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/")
    .build(),

  AlertRuleBuilder.create("rds-mysql-high-disk-queue")
    .name("RDS MySQL High Disk Queue Depth")
    .description("RDS MySQL disk queue depth is high indicating I/O saturation")
    .category(RuleCategory.RDS_MYSQL, "performance")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("aws_rds_disk_queue_depth_average")
        .avg()
        .gt(20)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "rds-mysql", type: "io" })
    .annotations({
      summary: "RDS MySQL disk queue depth is high",
      description:
        "RDS MySQL {{ $labels.dbinstance_identifier }} disk queue depth is {{ $value }} (>20)",
    })
    .promql("aws_rds_disk_queue_depth_average > 20")
    .source("aws-cloudwatch", "https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/")
    .build(),
];

RDSMySQLCategory.groups.forEach((group) => {
  group.rules = RDSMySQLRules.filter((rule) => rule.subcategory === group.id);
});
