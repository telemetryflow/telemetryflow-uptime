/**
 * AWS RDS PostgreSQL Alert Rules
 * Based on AWS CloudWatch RDS metrics + PostgreSQL engine signals
 * @see https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/monitoring-cloudwatch.html
 */

import {
  AlertRuleTemplate,
  AlertRuleCategory,
  RuleCategory,
  DefaultDurations,
} from "../../types";
import { AlertRuleBuilder, ConditionBuilder } from "../../utils";

export const RDSPostgreSQLCategory: AlertRuleCategory = {
  metadata: {
    id: RuleCategory.RDS_POSTGRESQL,
    name: "AWS RDS PostgreSQL",
    description:
      "Monitor AWS RDS PostgreSQL availability, saturation, storage, replication, and transaction ID wraparound via CloudWatch",
    icon: "simple-icons:postgresql",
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
      description: "Replica lag and slot usage",
      rules: [],
    },
    {
      id: "maintenance",
      name: "Maintenance",
      description: "Transaction ID wraparound, logs, latency",
      rules: [],
    },
  ],
};

export const RDSPostgreSQLRules: AlertRuleTemplate[] = [
  // ==================== AVAILABILITY ====================
  AlertRuleBuilder.create("rds-postgresql-instance-down")
    .name("RDS PostgreSQL Instance Down")
    .description("RDS PostgreSQL instance engine uptime reset — restarted or unreachable")
    .category(RuleCategory.RDS_POSTGRESQL, "availability")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("aws_rds_engine_uptime_average")
        .last()
        .lt(60)
        .duration(DefaultDurations.SHORT)
        .build(),
    )
    .labels({ component: "rds-postgresql", type: "availability" })
    .annotations({
      summary: "RDS PostgreSQL instance is down or recently restarted",
      description:
        "RDS PostgreSQL {{ $labels.dbinstance_identifier }} engine uptime is {{ $value }}s",
    })
    .promql("aws_rds_engine_uptime_average < 60")
    .source("aws-cloudwatch", "https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/")
    .build(),

  AlertRuleBuilder.create("rds-postgresql-high-connections")
    .name("RDS PostgreSQL High Connections")
    .description("RDS PostgreSQL connection usage is high")
    .category(RuleCategory.RDS_POSTGRESQL, "availability")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("aws_rds_database_connections_average")
        .avg()
        .gt(80)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "rds-postgresql", type: "connections" })
    .annotations({
      summary: "RDS PostgreSQL connection usage is high",
      description:
        "RDS PostgreSQL {{ $labels.dbinstance_identifier }} is using {{ $value }}% of max connections",
    })
    .promql("aws_rds_database_connections_average > 80")
    .source("aws-cloudwatch", "https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/")
    .build(),

  // ==================== SATURATION ====================
  AlertRuleBuilder.create("rds-postgresql-high-cpu")
    .name("RDS PostgreSQL High CPU Utilization")
    .description("RDS PostgreSQL CPU utilization is high")
    .category(RuleCategory.RDS_POSTGRESQL, "saturation")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("aws_rds_cpuutilization_average")
        .avg()
        .gt(85)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "rds-postgresql", type: "cpu" })
    .annotations({
      summary: "RDS PostgreSQL CPU utilization is high",
      description:
        "RDS PostgreSQL {{ $labels.dbinstance_identifier }} CPU is {{ $value }}% (>85%)",
    })
    .promql("aws_rds_cpuutilization_average > 85")
    .source("aws-cloudwatch", "https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/")
    .build(),

  AlertRuleBuilder.create("rds-postgresql-low-freeable-memory")
    .name("RDS PostgreSQL Low Freeable Memory")
    .description("RDS PostgreSQL freeable memory is critically low")
    .category(RuleCategory.RDS_POSTGRESQL, "saturation")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("aws_rds_freeable_memory_average")
        .avg()
        .lt(268435456)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "rds-postgresql", type: "memory" })
    .annotations({
      summary: "RDS PostgreSQL freeable memory is low",
      description:
        "RDS PostgreSQL {{ $labels.dbinstance_identifier }} freeable memory is {{ $value | humanize1024 }} (<256MB)",
    })
    .promql("aws_rds_freeable_memory_average < 268435456")
    .source("aws-cloudwatch", "https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/")
    .build(),

  AlertRuleBuilder.create("rds-postgresql-low-free-storage")
    .name("RDS PostgreSQL Low Free Storage")
    .description("RDS PostgreSQL free storage space is critically low")
    .category(RuleCategory.RDS_POSTGRESQL, "saturation")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("aws_rds_free_storage_space_average")
        .last()
        .lt(10)
        .duration(DefaultDurations.LONG)
        .build(),
    )
    .labels({ component: "rds-postgresql", type: "storage" })
    .annotations({
      summary: "RDS PostgreSQL free storage is low",
      description:
        "RDS PostgreSQL {{ $labels.dbinstance_identifier }} free storage is {{ $value }}% remaining (<10%)",
    })
    .promql("(aws_rds_free_storage_space_average / aws_rds_allocated_storage) * 100 < 10")
    .source("aws-cloudwatch", "https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/")
    .build(),

  // ==================== REPLICATION ====================
  AlertRuleBuilder.create("rds-postgresql-high-replica-lag")
    .name("RDS PostgreSQL High Replica Lag")
    .description("RDS PostgreSQL read replica lag is high")
    .category(RuleCategory.RDS_POSTGRESQL, "replication")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("aws_rds_replica_lag_average")
        .avg()
        .gt(30)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "rds-postgresql", type: "replication" })
    .annotations({
      summary: "RDS PostgreSQL replica lag is high",
      description:
        "RDS PostgreSQL replica {{ $labels.dbinstance_identifier }} lag is {{ $value }}s (>30s)",
    })
    .promql("aws_rds_replica_lag_average > 30")
    .source("aws-cloudwatch", "https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/")
    .build(),

  AlertRuleBuilder.create("rds-postgresql-high-replication-slot-disk")
    .name("RDS PostgreSQL High Replication Slot Disk Usage")
    .description("RDS PostgreSQL replication slot disk usage is high — inactive/lagging slot")
    .category(RuleCategory.RDS_POSTGRESQL, "replication")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("aws_rds_replication_slot_disk_usage_average")
        .last()
        .gt(5368709120)
        .duration(DefaultDurations.LONG)
        .build(),
    )
    .labels({ component: "rds-postgresql", type: "replication" })
    .annotations({
      summary: "RDS PostgreSQL replication slot disk usage is high",
      description:
        "RDS PostgreSQL {{ $labels.dbinstance_identifier }} replication slot disk usage is {{ $value | humanize1024 }} (>5GB)",
    })
    .promql("aws_rds_replication_slot_disk_usage_average > 5368709120")
    .source("aws-cloudwatch", "https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/")
    .build(),

  // ==================== MAINTENANCE ====================
  AlertRuleBuilder.create("rds-postgresql-txid-wraparound")
    .name("RDS PostgreSQL Transaction ID Wraparound Risk")
    .description("RDS PostgreSQL is approaching transaction ID wraparound — vacuum needed")
    .category(RuleCategory.RDS_POSTGRESQL, "maintenance")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("aws_rds_maximum_used_transaction_ids_average")
        .last()
        .gt(1000000000)
        .duration(DefaultDurations.LONG)
        .build(),
    )
    .labels({ component: "rds-postgresql", type: "wraparound" })
    .annotations({
      summary: "RDS PostgreSQL transaction ID wraparound risk",
      description:
        "RDS PostgreSQL {{ $labels.dbinstance_identifier }} max used transaction IDs is {{ $value }} (>1B) — run VACUUM",
    })
    .promql("aws_rds_maximum_used_transaction_ids_average > 1000000000")
    .source("aws-cloudwatch", "https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/")
    .build(),

  AlertRuleBuilder.create("rds-postgresql-high-txlog-disk")
    .name("RDS PostgreSQL High Transaction Logs Disk Usage")
    .description("RDS PostgreSQL transaction logs disk usage is high")
    .category(RuleCategory.RDS_POSTGRESQL, "maintenance")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("aws_rds_transaction_logs_disk_usage_average")
        .last()
        .gt(10737418240)
        .duration(DefaultDurations.LONG)
        .build(),
    )
    .labels({ component: "rds-postgresql", type: "storage" })
    .annotations({
      summary: "RDS PostgreSQL transaction logs disk usage is high",
      description:
        "RDS PostgreSQL {{ $labels.dbinstance_identifier }} transaction logs disk usage is {{ $value | humanize1024 }} (>10GB)",
    })
    .promql("aws_rds_transaction_logs_disk_usage_average > 10737418240")
    .source("aws-cloudwatch", "https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/")
    .build(),
];

RDSPostgreSQLCategory.groups.forEach((group) => {
  group.rules = RDSPostgreSQLRules.filter((rule) => rule.subcategory === group.id);
});
