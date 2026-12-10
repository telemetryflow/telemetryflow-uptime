/**
 * CockroachDB Alert Rules
 * Based on CockroachDB Prometheus metrics (distributed SQL)
 * @see https://www.cockroachlabs.com/docs/stable/monitoring-and-alerting
 */

import {
  AlertRuleTemplate,
  AlertRuleCategory,
  RuleCategory,
  DefaultDurations,
} from "../../types";
import { AlertRuleBuilder, ConditionBuilder } from "../../utils";

export const CockroachDBCategory: AlertRuleCategory = {
  metadata: {
    id: RuleCategory.COCKROACHDB,
    name: "CockroachDB",
    description:
      "Monitor CockroachDB distributed SQL cluster: node liveness, ranges, and query latency",
    icon: "simple-icons:cockroachlabs",
    exporter: "cockroachdb",
    documentationUrl:
      "https://www.cockroachlabs.com/docs/stable/monitoring-and-alerting",
    ruleCount: 9,
  },
  groups: [
    {
      id: "liveness",
      name: "Liveness",
      description: "Node availability and cluster health",
      rules: [],
    },
    {
      id: "ranges",
      name: "Ranges",
      description: "Range replication and availability",
      rules: [],
    },
    {
      id: "resources",
      name: "Resources",
      description: "CPU, memory, and disk saturation",
      rules: [],
    },
    {
      id: "sql",
      name: "SQL",
      description: "Query latency and clock health",
      rules: [],
    },
  ],
};

export const CockroachDBRules: AlertRuleTemplate[] = [
  // ==================== LIVENESS ====================
  AlertRuleBuilder.create("cockroachdb-node-down")
    .name("CockroachDB Node Down")
    .description("A CockroachDB node is not reporting as live")
    .category(RuleCategory.COCKROACHDB, "liveness")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("liveness_livenodes")
        .last()
        .lt(3)
        .duration(DefaultDurations.SHORT)
        .build(),
    )
    .labels({ component: "cockroachdb", type: "liveness" })
    .annotations({
      summary: "CockroachDB node is down",
      description:
        "CockroachDB cluster reports only {{ $value }} live nodes — a node is unavailable",
    })
    .promql("min(liveness_livenodes) < 3")
    .source("CockroachDB", "https://www.cockroachlabs.com/docs/stable/monitoring-and-alerting")
    .build(),

  AlertRuleBuilder.create("cockroachdb-liveness-heartbeat-failures")
    .name("CockroachDB Liveness Heartbeat Failures")
    .description("CockroachDB node liveness heartbeats are failing")
    .category(RuleCategory.COCKROACHDB, "liveness")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("liveness_heartbeatfailures")
        .rate()
        .gt(0.5)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "cockroachdb", type: "liveness" })
    .annotations({
      summary: "CockroachDB liveness heartbeat failures",
      description:
        "CockroachDB node {{ $labels.instance }} is failing liveness heartbeats at {{ $value }}/s",
    })
    .promql("rate(liveness_heartbeatfailures[5m]) > 0.5")
    .source("CockroachDB", "https://www.cockroachlabs.com/docs/stable/monitoring-and-alerting")
    .build(),

  // ==================== RANGES ====================
  AlertRuleBuilder.create("cockroachdb-under-replicated-ranges")
    .name("CockroachDB Under-Replicated Ranges")
    .description("CockroachDB has ranges with fewer replicas than desired")
    .category(RuleCategory.COCKROACHDB, "ranges")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("ranges_underreplicated")
        .max()
        .gt(0)
        .duration(DefaultDurations.LONG)
        .build(),
    )
    .labels({ component: "cockroachdb", type: "ranges" })
    .annotations({
      summary: "CockroachDB under-replicated ranges detected",
      description:
        "CockroachDB has {{ $value }} under-replicated ranges on {{ $labels.instance }} for over 15 minutes",
    })
    .promql("max(ranges_underreplicated) > 0")
    .source("CockroachDB", "https://www.cockroachlabs.com/docs/stable/monitoring-and-alerting")
    .build(),

  AlertRuleBuilder.create("cockroachdb-unavailable-ranges")
    .name("CockroachDB Unavailable Ranges")
    .description("CockroachDB has ranges that are unavailable (lost quorum)")
    .category(RuleCategory.COCKROACHDB, "ranges")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("ranges_unavailable")
        .max()
        .gt(0)
        .duration(DefaultDurations.SHORT)
        .build(),
    )
    .labels({ component: "cockroachdb", type: "ranges" })
    .annotations({
      summary: "CockroachDB unavailable ranges detected",
      description:
        "CockroachDB has {{ $value }} unavailable ranges — data may be inaccessible",
    })
    .promql("max(ranges_unavailable) > 0")
    .source("CockroachDB", "https://www.cockroachlabs.com/docs/stable/monitoring-and-alerting")
    .build(),

  // ==================== RESOURCES ====================
  AlertRuleBuilder.create("cockroachdb-high-cpu")
    .name("CockroachDB High CPU Usage")
    .description("CockroachDB node CPU usage is high")
    .category(RuleCategory.COCKROACHDB, "resources")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("sys_cpu_combined_percent_normalized")
        .avg()
        .gt(0.85)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "cockroachdb", type: "cpu" })
    .annotations({
      summary: "CockroachDB CPU usage is high",
      description:
        "CockroachDB node {{ $labels.instance }} CPU utilisation is {{ $value }} (normalized)",
    })
    .promql("sys_cpu_combined_percent_normalized > 0.85")
    .source("CockroachDB", "https://www.cockroachlabs.com/docs/stable/monitoring-and-alerting")
    .build(),

  AlertRuleBuilder.create("cockroachdb-high-memory")
    .name("CockroachDB High Memory Usage")
    .description("CockroachDB node RSS memory usage is high")
    .category(RuleCategory.COCKROACHDB, "resources")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("sys_rss_percent")
        .avg()
        .gt(90)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "cockroachdb", type: "memory" })
    .annotations({
      summary: "CockroachDB memory usage is high",
      description:
        "CockroachDB node {{ $labels.instance }} memory usage is {{ $value }}%",
    })
    .promql("sys_rss / on(instance) node_memory_MemTotal_bytes * 100 > 90")
    .source("CockroachDB", "https://www.cockroachlabs.com/docs/stable/monitoring-and-alerting")
    .build(),

  AlertRuleBuilder.create("cockroachdb-low-disk-space")
    .name("CockroachDB Low Disk Space")
    .description("CockroachDB store is running low on available disk capacity")
    .category(RuleCategory.COCKROACHDB, "resources")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("capacity_used_percent")
        .max()
        .gt(85)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "cockroachdb", type: "disk" })
    .annotations({
      summary: "CockroachDB disk space is low",
      description:
        "CockroachDB store on {{ $labels.instance }} is {{ $value }}% full",
    })
    .promql("capacity_used / capacity * 100 > 85")
    .source("CockroachDB", "https://www.cockroachlabs.com/docs/stable/monitoring-and-alerting")
    .build(),

  // ==================== SQL ====================
  AlertRuleBuilder.create("cockroachdb-high-sql-latency")
    .name("CockroachDB High SQL Latency")
    .description("CockroachDB SQL query service latency (p99) is high")
    .category(RuleCategory.COCKROACHDB, "sql")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("sql_service_latency")
        .p99()
        .gt(1000)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "cockroachdb", type: "latency" })
    .annotations({
      summary: "CockroachDB SQL latency is high",
      description:
        "CockroachDB node {{ $labels.instance }} p99 SQL service latency is {{ $value }}ms",
    })
    .promql(
      "histogram_quantile(0.99, sum(rate(sql_service_latency_bucket[5m])) by (le, instance)) / 1e6 > 1000",
    )
    .source("CockroachDB", "https://www.cockroachlabs.com/docs/stable/monitoring-and-alerting")
    .build(),

  AlertRuleBuilder.create("cockroachdb-high-clock-offset")
    .name("CockroachDB High Clock Offset")
    .description("CockroachDB node clock offset is high, risking node death")
    .category(RuleCategory.COCKROACHDB, "sql")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("clock_offset_meannanos")
        .max()
        .gt(300000000)
        .duration(DefaultDurations.SHORT)
        .build(),
    )
    .labels({ component: "cockroachdb", type: "clock" })
    .annotations({
      summary: "CockroachDB clock offset is high",
      description:
        "CockroachDB node {{ $labels.instance }} mean clock offset is {{ $value }}ns — approaching the max-offset limit",
    })
    .promql("clock_offset_meannanos > 300000000")
    .source("CockroachDB", "https://www.cockroachlabs.com/docs/stable/monitoring-and-alerting")
    .build(),
];

// Update category with rules
CockroachDBCategory.groups.forEach((group) => {
  group.rules = CockroachDBRules.filter((rule) => rule.subcategory === group.id);
});
