/**
 * TimescaleDB Alert Rules
 * Based on PostgreSQL exporter metrics plus TimescaleDB-specific signals
 * @see https://docs.timescale.com/self-hosted/latest/troubleshooting/
 */

import {
  AlertRuleTemplate,
  AlertRuleCategory,
  RuleCategory,
  DefaultDurations,
} from "../../types";
import { AlertRuleBuilder, ConditionBuilder } from "../../utils";

export const TimescaleDBCategory: AlertRuleCategory = {
  metadata: {
    id: RuleCategory.TIMESCALEDB,
    name: "TimescaleDB",
    description:
      "Monitor TimescaleDB hypertables, chunks, compression, and PostgreSQL core health",
    icon: "simple-icons:timescale",
    exporter: "postgres_exporter",
    documentationUrl:
      "https://docs.timescale.com/self-hosted/latest/troubleshooting/",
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
      id: "performance",
      name: "Performance",
      description: "Cache, deadlocks, and replication",
      rules: [],
    },
    {
      id: "hypertables",
      name: "Hypertables",
      description: "Chunks, compression, and background workers",
      rules: [],
    },
  ],
};

export const TimescaleDBRules: AlertRuleTemplate[] = [
  // ==================== AVAILABILITY ====================
  AlertRuleBuilder.create("timescaledb-down")
    .name("TimescaleDB Down")
    .description("TimescaleDB instance is unreachable")
    .category(RuleCategory.TIMESCALEDB, "availability")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("pg_up")
        .last()
        .eq(0)
        .duration(DefaultDurations.SHORT)
        .build(),
    )
    .labels({ component: "timescaledb", type: "availability" })
    .annotations({
      summary: "TimescaleDB instance is down",
      description:
        "TimescaleDB instance {{ $labels.instance }} has been unreachable for more than 1 minute",
    })
    .promql("pg_up == 0")
    .source("postgres_exporter", "https://github.com/prometheus-community/postgres_exporter")
    .build(),

  AlertRuleBuilder.create("timescaledb-too-many-connections")
    .name("TimescaleDB Too Many Connections")
    .description("TimescaleDB is approaching the maximum connection limit")
    .category(RuleCategory.TIMESCALEDB, "availability")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("pg_stat_activity_count")
        .avg()
        .gt(80)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "timescaledb", type: "connections" })
    .annotations({
      summary: "TimescaleDB connection usage is high",
      description:
        "TimescaleDB instance {{ $labels.instance }} is using {{ $value }}% of available connections",
    })
    .promql(
      "sum by (instance) (pg_stat_activity_count) / on(instance) pg_settings_max_connections * 100 > 80",
    )
    .source("postgres_exporter", "https://github.com/prometheus-community/postgres_exporter")
    .build(),

  // ==================== PERFORMANCE ====================
  AlertRuleBuilder.create("timescaledb-low-cache-hit-ratio")
    .name("TimescaleDB Low Cache Hit Ratio")
    .description("TimescaleDB shared buffer cache hit ratio is low")
    .category(RuleCategory.TIMESCALEDB, "performance")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("pg_stat_database_cache_hit_ratio")
        .avg()
        .lt(90)
        .duration(DefaultDurations.LONG)
        .build(),
    )
    .labels({ component: "timescaledb", type: "cache" })
    .annotations({
      summary: "TimescaleDB cache hit ratio is low",
      description:
        "TimescaleDB database {{ $labels.datname }} cache hit ratio is {{ $value }}% (below 90%)",
    })
    .promql(
      "rate(pg_stat_database_blks_hit[5m]) / (rate(pg_stat_database_blks_hit[5m]) + rate(pg_stat_database_blks_read[5m])) * 100 < 90",
    )
    .source("postgres_exporter", "https://github.com/prometheus-community/postgres_exporter")
    .build(),

  AlertRuleBuilder.create("timescaledb-high-deadlocks")
    .name("TimescaleDB High Deadlock Rate")
    .description("TimescaleDB is experiencing a high rate of deadlocks")
    .category(RuleCategory.TIMESCALEDB, "performance")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("pg_stat_database_deadlocks")
        .rate()
        .gt(1)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "timescaledb", type: "deadlocks" })
    .annotations({
      summary: "TimescaleDB deadlocks detected",
      description:
        "TimescaleDB database {{ $labels.datname }} is seeing {{ $value }} deadlocks/s",
    })
    .promql("rate(pg_stat_database_deadlocks[5m]) > 1")
    .source("postgres_exporter", "https://github.com/prometheus-community/postgres_exporter")
    .build(),

  AlertRuleBuilder.create("timescaledb-replication-lag")
    .name("TimescaleDB Replication Lag High")
    .description("TimescaleDB replica is lagging behind the primary")
    .category(RuleCategory.TIMESCALEDB, "performance")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("pg_replication_lag_seconds")
        .max()
        .gt(60)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "timescaledb", type: "replication" })
    .annotations({
      summary: "TimescaleDB replication lag is high",
      description:
        "TimescaleDB replica {{ $labels.instance }} is lagging {{ $value }}s behind the primary",
    })
    .promql("pg_replication_lag_seconds > 60")
    .source("postgres_exporter", "https://github.com/prometheus-community/postgres_exporter")
    .build(),

  // ==================== HYPERTABLES ====================
  AlertRuleBuilder.create("timescaledb-high-chunk-count")
    .name("TimescaleDB High Chunk Count")
    .description("A TimescaleDB hypertable has an excessive number of chunks")
    .category(RuleCategory.TIMESCALEDB, "hypertables")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("timescaledb_hypertable_chunks_total")
        .max()
        .gt(10000)
        .duration(DefaultDurations.LONG)
        .build(),
    )
    .labels({ component: "timescaledb", type: "chunks" })
    .annotations({
      summary: "TimescaleDB hypertable chunk count is high",
      description:
        "Hypertable {{ $labels.hypertable }} has {{ $value }} chunks — consider larger chunk intervals or retention policies",
    })
    .promql("timescaledb_hypertable_chunks_total > 10000")
    .source("TelemetryFlow Platform", "https://docs.timescale.com/")
    .build(),

  AlertRuleBuilder.create("timescaledb-low-compression-ratio")
    .name("TimescaleDB Low Compression Ratio")
    .description("TimescaleDB compression is yielding a poor ratio")
    .category(RuleCategory.TIMESCALEDB, "hypertables")
    .severity("info")
    .condition(
      ConditionBuilder.create()
        .metric("timescaledb_compression_ratio")
        .avg()
        .lt(2)
        .duration(DefaultDurations.EXTENDED)
        .build(),
    )
    .labels({ component: "timescaledb", type: "compression" })
    .annotations({
      summary: "TimescaleDB compression ratio is low",
      description:
        "Hypertable {{ $labels.hypertable }} compression ratio is {{ $value }}x (below 2x) — review compression settings",
    })
    .promql("timescaledb_compression_ratio < 2")
    .source("TelemetryFlow Platform", "https://docs.timescale.com/")
    .build(),

  AlertRuleBuilder.create("timescaledb-compression-jobs-failing")
    .name("TimescaleDB Compression Jobs Failing")
    .description("TimescaleDB background compression jobs are failing")
    .category(RuleCategory.TIMESCALEDB, "hypertables")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("timescaledb_job_failures_total")
        .rate()
        .gt(0)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "timescaledb", type: "jobs" })
    .annotations({
      summary: "TimescaleDB background jobs are failing",
      description:
        "TimescaleDB job {{ $labels.job_id }} on {{ $labels.instance }} is failing at {{ $value }} failures/s",
    })
    .promql("rate(timescaledb_job_failures_total[5m]) > 0")
    .source("TelemetryFlow Platform", "https://docs.timescale.com/")
    .build(),

  AlertRuleBuilder.create("timescaledb-background-workers-saturated")
    .name("TimescaleDB Background Workers Saturated")
    .description("TimescaleDB background workers are near their configured limit")
    .category(RuleCategory.TIMESCALEDB, "hypertables")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("timescaledb_background_workers_used_percent")
        .avg()
        .gt(90)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "timescaledb", type: "workers" })
    .annotations({
      summary: "TimescaleDB background workers saturated",
      description:
        "TimescaleDB instance {{ $labels.instance }} is using {{ $value }}% of background workers — jobs may queue",
    })
    .promql("timescaledb_background_workers_used_percent > 90")
    .source("TelemetryFlow Platform", "https://docs.timescale.com/")
    .build(),
];

// Update category with rules
TimescaleDBCategory.groups.forEach((group) => {
  group.rules = TimescaleDBRules.filter((rule) => rule.subcategory === group.id);
});
