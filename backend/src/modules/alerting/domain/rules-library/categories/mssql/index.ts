/**
 * Microsoft SQL Server Alert Rules
 * Based on sql_exporter / mssql_exporter metrics
 * @see https://github.com/awaragi/prometheus-mssql-exporter
 */

import {
  AlertRuleTemplate,
  AlertRuleCategory,
  RuleCategory,
  DefaultDurations,
} from "../../types";
import { AlertRuleBuilder, ConditionBuilder } from "../../utils";

export const MSSQLCategory: AlertRuleCategory = {
  metadata: {
    id: RuleCategory.MSSQL,
    name: "Microsoft SQL Server",
    description:
      "Monitor Microsoft SQL Server availability, connections, memory, and transaction health",
    icon: "simple-icons:microsoftsqlserver",
    exporter: "mssql_exporter",
    documentationUrl: "https://github.com/awaragi/prometheus-mssql-exporter",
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
      id: "resources",
      name: "Resources",
      description: "CPU, memory, and transaction log",
      rules: [],
    },
    {
      id: "performance",
      name: "Performance",
      description: "Deadlocks, blocking, and throughput",
      rules: [],
    },
  ],
};

export const MSSQLRules: AlertRuleTemplate[] = [
  // ==================== AVAILABILITY ====================
  AlertRuleBuilder.create("mssql-down")
    .name("SQL Server Down")
    .description("Microsoft SQL Server instance is unreachable")
    .category(RuleCategory.MSSQL, "availability")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("mssql_up")
        .last()
        .eq(0)
        .duration(DefaultDurations.SHORT)
        .build(),
    )
    .labels({ component: "mssql", type: "availability" })
    .annotations({
      summary: "SQL Server instance is down",
      description:
        "SQL Server instance {{ $labels.instance }} has been unreachable for more than 1 minute",
    })
    .promql("mssql_up == 0")
    .source("mssql_exporter", "https://github.com/awaragi/prometheus-mssql-exporter")
    .build(),

  AlertRuleBuilder.create("mssql-high-connections")
    .name("SQL Server High Connections")
    .description("SQL Server user connection count is high")
    .category(RuleCategory.MSSQL, "availability")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("mssql_connections_percent")
        .avg()
        .gt(80)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "mssql", type: "connections" })
    .annotations({
      summary: "SQL Server connection usage is high",
      description:
        "SQL Server instance {{ $labels.instance }} is using {{ $value }}% of allowed connections",
    })
    .promql("mssql_connections / mssql_max_connections * 100 > 80")
    .source("mssql_exporter", "https://github.com/awaragi/prometheus-mssql-exporter")
    .build(),

  // ==================== RESOURCES ====================
  AlertRuleBuilder.create("mssql-high-cpu")
    .name("SQL Server High CPU Usage")
    .description("SQL Server process CPU usage is high")
    .category(RuleCategory.MSSQL, "resources")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("mssql_process_cpu_percent")
        .avg()
        .gt(85)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "mssql", type: "cpu" })
    .annotations({
      summary: "SQL Server CPU usage is high",
      description:
        "SQL Server instance {{ $labels.instance }} CPU usage is {{ $value }}%",
    })
    .promql("mssql_process_cpu_percent > 85")
    .source("mssql_exporter", "https://github.com/awaragi/prometheus-mssql-exporter")
    .build(),

  AlertRuleBuilder.create("mssql-low-buffer-cache-hit-ratio")
    .name("SQL Server Low Buffer Cache Hit Ratio")
    .description("SQL Server buffer cache hit ratio is low, indicating memory pressure")
    .category(RuleCategory.MSSQL, "resources")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("mssql_buffer_cache_hit_ratio")
        .avg()
        .lt(90)
        .duration(DefaultDurations.LONG)
        .build(),
    )
    .labels({ component: "mssql", type: "memory" })
    .annotations({
      summary: "SQL Server buffer cache hit ratio is low",
      description:
        "SQL Server instance {{ $labels.instance }} buffer cache hit ratio is {{ $value }}% (below 90%)",
    })
    .promql("mssql_buffer_cache_hit_ratio < 90")
    .source("mssql_exporter", "https://github.com/awaragi/prometheus-mssql-exporter")
    .build(),

  AlertRuleBuilder.create("mssql-high-transaction-log-usage")
    .name("SQL Server High Transaction Log Usage")
    .description("A SQL Server database transaction log is nearly full")
    .category(RuleCategory.MSSQL, "resources")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("mssql_log_growths")
        .max()
        .gt(90)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "mssql", type: "transaction-log" })
    .annotations({
      summary: "SQL Server transaction log usage is high",
      description:
        "SQL Server database {{ $labels.database }} transaction log is {{ $value }}% full",
    })
    .promql("mssql_log_bytes_used / mssql_log_bytes_total * 100 > 90")
    .source("mssql_exporter", "https://github.com/awaragi/prometheus-mssql-exporter")
    .build(),

  // ==================== PERFORMANCE ====================
  AlertRuleBuilder.create("mssql-high-deadlocks")
    .name("SQL Server High Deadlock Rate")
    .description("SQL Server is experiencing a high rate of deadlocks")
    .category(RuleCategory.MSSQL, "performance")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("mssql_deadlocks")
        .rate()
        .gt(1)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "mssql", type: "deadlocks" })
    .annotations({
      summary: "SQL Server deadlocks detected",
      description:
        "SQL Server instance {{ $labels.instance }} is seeing {{ $value }} deadlocks/s",
    })
    .promql("rate(mssql_deadlocks[5m]) > 1")
    .source("mssql_exporter", "https://github.com/awaragi/prometheus-mssql-exporter")
    .build(),

  AlertRuleBuilder.create("mssql-blocked-processes")
    .name("SQL Server Blocked Processes")
    .description("SQL Server has processes blocked waiting on locks")
    .category(RuleCategory.MSSQL, "performance")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("mssql_processes_blocked")
        .max()
        .gt(5)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "mssql", type: "blocking" })
    .annotations({
      summary: "SQL Server blocked processes detected",
      description:
        "SQL Server instance {{ $labels.instance }} has {{ $value }} blocked processes",
    })
    .promql("mssql_processes_blocked > 5")
    .source("mssql_exporter", "https://github.com/awaragi/prometheus-mssql-exporter")
    .build(),

  AlertRuleBuilder.create("mssql-failed-jobs")
    .name("SQL Server Agent Job Failures")
    .description("SQL Server Agent jobs are failing")
    .category(RuleCategory.MSSQL, "performance")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("mssql_agent_job_failures")
        .rate()
        .gt(0)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "mssql", type: "jobs" })
    .annotations({
      summary: "SQL Server Agent job failures",
      description:
        "SQL Server Agent job {{ $labels.job_name }} on {{ $labels.instance }} is failing",
    })
    .promql("rate(mssql_agent_job_failures[5m]) > 0")
    .source("mssql_exporter", "https://github.com/awaragi/prometheus-mssql-exporter")
    .build(),

  AlertRuleBuilder.create("mssql-low-batch-requests")
    .name("SQL Server Batch Request Throughput Drop")
    .description("SQL Server batch request throughput has dropped sharply")
    .category(RuleCategory.MSSQL, "performance")
    .severity("info")
    .condition(
      ConditionBuilder.create()
        .metric("mssql_batch_requests")
        .rate()
        .lt(1)
        .duration(DefaultDurations.LONG)
        .build(),
    )
    .labels({ component: "mssql", type: "throughput" })
    .annotations({
      summary: "SQL Server batch request throughput is low",
      description:
        "SQL Server instance {{ $labels.instance }} batch request rate dropped to {{ $value }}/s",
    })
    .promql("rate(mssql_batch_requests[5m]) < 1")
    .source("mssql_exporter", "https://github.com/awaragi/prometheus-mssql-exporter")
    .build(),
];

// Update category with rules
MSSQLCategory.groups.forEach((group) => {
  group.rules = MSSQLRules.filter((rule) => rule.subcategory === group.id);
});
