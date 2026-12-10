/**
 * Valkey Alert Rules
 * Mirrors Redis alerting patterns for the Valkey key-value store
 * @see https://valkey.io/
 */

import {
  AlertRuleTemplate,
  AlertRuleCategory,
  RuleCategory,
  DefaultDurations,
} from "../../types";
import { AlertRuleBuilder, ConditionBuilder } from "../../utils";

export const ValkeyCategory: AlertRuleCategory = {
  metadata: {
    id: RuleCategory.VALKEY,
    name: "Valkey",
    description:
      "Monitor Valkey key-value store availability, memory, evictions, clients, and replication",
    icon: "simple-icons:valkey",
    exporter: "valkey_exporter",
    documentationUrl: "https://valkey.io/topics/monitoring/",
    ruleCount: 9,
  },
  groups: [
    {
      id: "availability",
      name: "Availability",
      description: "Instance availability and persistence",
      rules: [],
    },
    {
      id: "memory",
      name: "Memory",
      description: "Memory usage and evictions",
      rules: [],
    },
    {
      id: "clients",
      name: "Clients",
      description: "Connected and blocked clients",
      rules: [],
    },
    {
      id: "replication",
      name: "Replication",
      description: "Replication link health",
      rules: [],
    },
  ],
};

export const ValkeyRules: AlertRuleTemplate[] = [
  // ==================== AVAILABILITY ====================
  AlertRuleBuilder.create("valkey-down")
    .name("Valkey Down")
    .description("Valkey instance is unreachable or not responding")
    .category(RuleCategory.VALKEY, "availability")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("valkey_up")
        .last()
        .eq(0)
        .duration(DefaultDurations.SHORT)
        .build(),
    )
    .labels({ component: "valkey", type: "availability" })
    .annotations({
      summary: "Valkey instance is down",
      description:
        "Valkey instance {{ $labels.instance }} has been unreachable for more than 1 minute",
    })
    .promql("valkey_up == 0")
    .source("valkey_exporter", "https://github.com/valkey-io/valkey")
    .build(),

  AlertRuleBuilder.create("valkey-rdb-last-save-failed")
    .name("Valkey RDB Last Save Failed")
    .description("Valkey last RDB snapshot save failed")
    .category(RuleCategory.VALKEY, "availability")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("valkey_rdb_last_bgsave_status")
        .last()
        .eq(0)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "valkey", type: "persistence" })
    .annotations({
      summary: "Valkey RDB save failed",
      description:
        "Valkey instance {{ $labels.instance }} failed its last background RDB save — data durability at risk",
    })
    .promql("valkey_rdb_last_bgsave_status == 0")
    .source("valkey_exporter", "https://github.com/valkey-io/valkey")
    .build(),

  AlertRuleBuilder.create("valkey-rejected-connections")
    .name("Valkey Rejected Connections")
    .description("Valkey is rejecting new connections (maxclients reached)")
    .category(RuleCategory.VALKEY, "availability")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("valkey_rejected_connections_total")
        .rate()
        .gt(0)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "valkey", type: "connections" })
    .annotations({
      summary: "Valkey is rejecting connections",
      description:
        "Valkey instance {{ $labels.instance }} rejected {{ $value }} connections/s — maxclients may be reached",
    })
    .promql("rate(valkey_rejected_connections_total[5m]) > 0")
    .source("valkey_exporter", "https://github.com/valkey-io/valkey")
    .build(),

  // ==================== MEMORY ====================
  AlertRuleBuilder.create("valkey-memory-high")
    .name("Valkey Memory Usage High")
    .description("Valkey memory usage is approaching maxmemory")
    .category(RuleCategory.VALKEY, "memory")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("valkey_memory_used_ratio")
        .avg()
        .gt(80)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "valkey", type: "memory" })
    .annotations({
      summary: "Valkey memory usage high",
      description:
        "Valkey instance {{ $labels.instance }} is using {{ $value }}% of maxmemory",
    })
    .promql(
      "valkey_memory_used_bytes / valkey_memory_max_bytes * 100 > 80",
    )
    .source("valkey_exporter", "https://github.com/valkey-io/valkey")
    .build(),

  AlertRuleBuilder.create("valkey-memory-critical")
    .name("Valkey Memory Usage Critical")
    .description("Valkey memory usage is critically close to maxmemory")
    .category(RuleCategory.VALKEY, "memory")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("valkey_memory_used_ratio")
        .avg()
        .gt(95)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "valkey", type: "memory" })
    .annotations({
      summary: "Valkey memory usage critical",
      description:
        "Valkey instance {{ $labels.instance }} is using {{ $value }}% of maxmemory — evictions imminent",
    })
    .promql(
      "valkey_memory_used_bytes / valkey_memory_max_bytes * 100 > 95",
    )
    .source("valkey_exporter", "https://github.com/valkey-io/valkey")
    .build(),

  AlertRuleBuilder.create("valkey-high-evictions")
    .name("Valkey High Eviction Rate")
    .description("Valkey is evicting keys at a high rate due to memory pressure")
    .category(RuleCategory.VALKEY, "memory")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("valkey_evicted_keys_total")
        .rate()
        .gt(10)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "valkey", type: "evictions" })
    .annotations({
      summary: "Valkey high eviction rate",
      description:
        "Valkey instance {{ $labels.instance }} is evicting {{ $value }} keys/s — increase memory or review usage",
    })
    .promql("rate(valkey_evicted_keys_total[5m]) > 10")
    .source("valkey_exporter", "https://github.com/valkey-io/valkey")
    .build(),

  AlertRuleBuilder.create("valkey-low-hit-ratio")
    .name("Valkey Low Keyspace Hit Ratio")
    .description("Valkey keyspace hit ratio is low, indicating poor cache efficiency")
    .category(RuleCategory.VALKEY, "memory")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("valkey_keyspace_hit_ratio")
        .avg()
        .lt(50)
        .duration(DefaultDurations.LONG)
        .build(),
    )
    .labels({ component: "valkey", type: "cache" })
    .annotations({
      summary: "Valkey low keyspace hit ratio",
      description:
        "Valkey instance {{ $labels.instance }} keyspace hit ratio is {{ $value }}% over the last 15 minutes",
    })
    .promql(
      "rate(valkey_keyspace_hits_total[5m]) / (rate(valkey_keyspace_hits_total[5m]) + rate(valkey_keyspace_misses_total[5m])) * 100 < 50",
    )
    .source("valkey_exporter", "https://github.com/valkey-io/valkey")
    .build(),

  // ==================== CLIENTS ====================
  AlertRuleBuilder.create("valkey-connected-clients-high")
    .name("Valkey Connected Clients High")
    .description("Valkey has a high number of connected clients")
    .category(RuleCategory.VALKEY, "clients")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("valkey_connected_clients")
        .avg()
        .gt(5000)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "valkey", type: "clients" })
    .annotations({
      summary: "Valkey connected clients high",
      description:
        "Valkey instance {{ $labels.instance }} has {{ $value }} connected clients",
    })
    .promql("valkey_connected_clients > 5000")
    .source("valkey_exporter", "https://github.com/valkey-io/valkey")
    .build(),

  // ==================== REPLICATION ====================
  AlertRuleBuilder.create("valkey-replication-link-down")
    .name("Valkey Replication Link Down")
    .description("Valkey replica lost its link with the master")
    .category(RuleCategory.VALKEY, "replication")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("valkey_master_link_up")
        .last()
        .eq(0)
        .duration(DefaultDurations.SHORT)
        .build(),
    )
    .labels({ component: "valkey", type: "replication" })
    .annotations({
      summary: "Valkey replication link down",
      description:
        "Valkey replica {{ $labels.instance }} has lost connection to its master",
    })
    .promql("valkey_master_link_up == 0")
    .source("valkey_exporter", "https://github.com/valkey-io/valkey")
    .build(),
];

// Update category with rules
ValkeyCategory.groups.forEach((group) => {
  group.rules = ValkeyRules.filter((rule) => rule.subcategory === group.id);
});
