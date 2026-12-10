/**
 * Memcached Alert Rules
 * @see https://github.com/prometheus/memcached_exporter
 */

import {
  AlertRuleTemplate,
  AlertRuleCategory,
  RuleCategory,
  DefaultDurations,
} from "../../types";
import { AlertRuleBuilder, ConditionBuilder } from "../../utils";

export const MemcacheCategory: AlertRuleCategory = {
  metadata: {
    id: RuleCategory.MEMCACHE,
    name: "Memcached",
    description:
      "Monitor Memcached availability, hit ratio, evictions, connections, and memory usage",
    icon: "simple-icons:memcached",
    exporter: "memcached_exporter",
    documentationUrl: "https://github.com/prometheus/memcached_exporter",
    ruleCount: 8,
  },
  groups: [
    {
      id: "availability",
      name: "Availability",
      description: "Instance availability and connections",
      rules: [],
    },
    {
      id: "cache",
      name: "Cache Efficiency",
      description: "Hit ratio and evictions",
      rules: [],
    },
    {
      id: "memory",
      name: "Memory",
      description: "Memory usage and expirations",
      rules: [],
    },
  ],
};

export const MemcacheRules: AlertRuleTemplate[] = [
  // ==================== AVAILABILITY ====================
  AlertRuleBuilder.create("memcache-down")
    .name("Memcached Down")
    .description("Memcached instance is unreachable or not responding")
    .category(RuleCategory.MEMCACHE, "availability")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("memcached_up")
        .last()
        .eq(0)
        .duration(DefaultDurations.SHORT)
        .build(),
    )
    .labels({ component: "memcached", type: "availability" })
    .annotations({
      summary: "Memcached instance is down",
      description:
        "Memcached instance {{ $labels.instance }} has been unreachable for more than 1 minute",
    })
    .promql("memcached_up == 0")
    .source("memcached_exporter", "https://github.com/prometheus/memcached_exporter")
    .build(),

  AlertRuleBuilder.create("memcache-connections-high")
    .name("Memcached Connections High")
    .description("Memcached current connections are approaching max connections")
    .category(RuleCategory.MEMCACHE, "availability")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("memcached_connections_ratio")
        .avg()
        .gt(85)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "memcached", type: "connections" })
    .annotations({
      summary: "Memcached connections high",
      description:
        "Memcached instance {{ $labels.instance }} is using {{ $value }}% of its max connections",
    })
    .promql(
      "memcached_current_connections / memcached_max_connections * 100 > 85",
    )
    .source("memcached_exporter", "https://github.com/prometheus/memcached_exporter")
    .build(),

  AlertRuleBuilder.create("memcache-connection-yields-high")
    .name("Memcached High Connection Yields")
    .description("Memcached is yielding connections at a high rate under load")
    .category(RuleCategory.MEMCACHE, "availability")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("memcached_connection_yields_total")
        .rate()
        .gt(10)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "memcached", type: "connections" })
    .annotations({
      summary: "Memcached high connection yields",
      description:
        "Memcached instance {{ $labels.instance }} is yielding {{ $value }} connections/s — server under load",
    })
    .promql("rate(memcached_connection_yields_total[5m]) > 10")
    .source("memcached_exporter", "https://github.com/prometheus/memcached_exporter")
    .build(),

  // ==================== CACHE EFFICIENCY ====================
  AlertRuleBuilder.create("memcache-low-hit-ratio")
    .name("Memcached Low Hit Ratio")
    .description("Memcached GET hit ratio is low, indicating poor cache efficiency")
    .category(RuleCategory.MEMCACHE, "cache")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("memcached_get_hit_ratio")
        .avg()
        .lt(50)
        .duration(DefaultDurations.LONG)
        .build(),
    )
    .labels({ component: "memcached", type: "cache" })
    .annotations({
      summary: "Memcached low hit ratio",
      description:
        "Memcached instance {{ $labels.instance }} GET hit ratio is {{ $value }}% over the last 15 minutes",
    })
    .promql(
      "rate(memcached_commands_total{command=\"get\",status=\"hit\"}[5m]) / rate(memcached_commands_total{command=\"get\"}[5m]) * 100 < 50",
    )
    .source("memcached_exporter", "https://github.com/prometheus/memcached_exporter")
    .build(),

  AlertRuleBuilder.create("memcache-high-evictions")
    .name("Memcached High Eviction Rate")
    .description("Memcached is evicting items at a high rate due to memory pressure")
    .category(RuleCategory.MEMCACHE, "cache")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("memcached_items_evicted_total")
        .rate()
        .gt(10)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "memcached", type: "evictions" })
    .annotations({
      summary: "Memcached high eviction rate",
      description:
        "Memcached instance {{ $labels.instance }} is evicting {{ $value }} items/s — increase memory limit",
    })
    .promql("rate(memcached_items_evicted_total[5m]) > 10")
    .source("memcached_exporter", "https://github.com/prometheus/memcached_exporter")
    .build(),

  AlertRuleBuilder.create("memcache-get-spike")
    .name("Memcached GET Command Spike")
    .description("Memcached GET command rate has spiked unusually high")
    .category(RuleCategory.MEMCACHE, "cache")
    .severity("info")
    .condition(
      ConditionBuilder.create()
        .metric("memcached_commands_total")
        .rate()
        .gt(50000)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "memcached", type: "traffic" })
    .annotations({
      summary: "Memcached GET command spike",
      description:
        "Memcached instance {{ $labels.instance }} is serving {{ $value }} GET commands/s",
    })
    .promql("rate(memcached_commands_total{command=\"get\"}[5m]) > 50000")
    .source("memcached_exporter", "https://github.com/prometheus/memcached_exporter")
    .build(),

  // ==================== MEMORY ====================
  AlertRuleBuilder.create("memcache-memory-high")
    .name("Memcached Memory Usage High")
    .description("Memcached memory usage is approaching the configured limit")
    .category(RuleCategory.MEMCACHE, "memory")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("memcached_memory_used_ratio")
        .avg()
        .gt(90)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "memcached", type: "memory" })
    .annotations({
      summary: "Memcached memory usage high",
      description:
        "Memcached instance {{ $labels.instance }} is using {{ $value }}% of limit_maxbytes",
    })
    .promql(
      "memcached_current_bytes / memcached_limit_bytes * 100 > 90",
    )
    .source("memcached_exporter", "https://github.com/prometheus/memcached_exporter")
    .build(),

  AlertRuleBuilder.create("memcache-high-expired-items")
    .name("Memcached High Expired Items Rate")
    .description("Memcached is expiring items at a high rate")
    .category(RuleCategory.MEMCACHE, "memory")
    .severity("info")
    .condition(
      ConditionBuilder.create()
        .metric("memcached_items_expired_total")
        .rate()
        .gt(100)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "memcached", type: "expirations" })
    .annotations({
      summary: "Memcached high expired items rate",
      description:
        "Memcached instance {{ $labels.instance }} is expiring {{ $value }} items/s",
    })
    .promql("rate(memcached_items_expired_total[5m]) > 100")
    .source("memcached_exporter", "https://github.com/prometheus/memcached_exporter")
    .build(),
];

// Update category with rules
MemcacheCategory.groups.forEach((group) => {
  group.rules = MemcacheRules.filter((rule) => rule.subcategory === group.id);
});
