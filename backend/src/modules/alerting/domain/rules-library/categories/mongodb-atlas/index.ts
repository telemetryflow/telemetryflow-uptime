/**
 * MongoDB Atlas Alert Rules
 * Based on MongoDB Atlas monitoring metrics
 * @see https://www.mongodb.com/docs/atlas/reference/alert-conditions/
 */

import {
  AlertRuleTemplate,
  AlertRuleCategory,
  RuleCategory,
  DefaultDurations,
} from "../../types";
import { AlertRuleBuilder, ConditionBuilder } from "../../utils";

export const MongoDBAtlasCategory: AlertRuleCategory = {
  metadata: {
    id: RuleCategory.MONGODB_ATLAS,
    name: "MongoDB Atlas",
    description:
      "Monitor MongoDB Atlas cluster connections, operations, replication, and resource saturation",
    icon: "simple-icons:mongodb",
    exporter: "mongodb-atlas",
    documentationUrl:
      "https://www.mongodb.com/docs/atlas/reference/alert-conditions/",
    ruleCount: 8,
  },
  groups: [
    {
      id: "connections",
      name: "Connections",
      description: "Connection saturation",
      rules: [],
    },
    {
      id: "operations",
      name: "Operations",
      description: "Opcounters and query load",
      rules: [],
    },
    {
      id: "replication",
      name: "Replication",
      description: "Oplog window and replication lag",
      rules: [],
    },
    {
      id: "saturation",
      name: "Saturation",
      description: "CPU, memory, disk, cache",
      rules: [],
    },
  ],
};

export const MongoDBAtlasRules: AlertRuleTemplate[] = [
  // ==================== CONNECTIONS ====================
  AlertRuleBuilder.create("mongodb-atlas-high-connections")
    .name("Atlas High Connections")
    .description("MongoDB Atlas connections are near the connection limit")
    .category(RuleCategory.MONGODB_ATLAS, "connections")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("mongodb_atlas_connections_percent")
        .avg()
        .gt(80)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "mongodb-atlas", type: "connections" })
    .annotations({
      summary: "Atlas connection usage is high",
      description:
        "Atlas cluster {{ $labels.cluster }} is using {{ $value }}% of the connection limit",
    })
    .promql("(mongodb_atlas_connections_current / mongodb_atlas_connections_available) * 100 > 80")
    .source("mongodb-atlas", "https://www.mongodb.com/docs/atlas/reference/alert-conditions/")
    .build(),

  // ==================== OPERATIONS ====================
  AlertRuleBuilder.create("mongodb-atlas-query-spike")
    .name("Atlas Query Operation Spike")
    .description("MongoDB Atlas query opcounter rate is abnormally high")
    .category(RuleCategory.MONGODB_ATLAS, "operations")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("mongodb_atlas_opcounters_query")
        .rate()
        .gt(5000)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "mongodb-atlas", type: "operations" })
    .annotations({
      summary: "Atlas query operation rate is high",
      description:
        "Atlas cluster {{ $labels.cluster }} query rate is {{ $value }} ops/s",
    })
    .promql("rate(mongodb_atlas_opcounters_query[5m]) > 5000")
    .source("mongodb-atlas", "https://www.mongodb.com/docs/atlas/reference/alert-conditions/")
    .build(),

  AlertRuleBuilder.create("mongodb-atlas-write-spike")
    .name("Atlas Write Operation Spike")
    .description("MongoDB Atlas insert/update opcounter rate is abnormally high")
    .category(RuleCategory.MONGODB_ATLAS, "operations")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("mongodb_atlas_opcounters_insert")
        .rate()
        .gt(3000)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "mongodb-atlas", type: "operations" })
    .annotations({
      summary: "Atlas write operation rate is high",
      description:
        "Atlas cluster {{ $labels.cluster }} insert/update rate is {{ $value }} ops/s",
    })
    .promql("rate(mongodb_atlas_opcounters_insert[5m]) + rate(mongodb_atlas_opcounters_update[5m]) > 3000")
    .source("mongodb-atlas", "https://www.mongodb.com/docs/atlas/reference/alert-conditions/")
    .build(),

  // ==================== REPLICATION ====================
  AlertRuleBuilder.create("mongodb-atlas-high-repl-lag")
    .name("Atlas High Replication Lag")
    .description("MongoDB Atlas secondary replication lag is high")
    .category(RuleCategory.MONGODB_ATLAS, "replication")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("mongodb_atlas_repl_oplog_lag_seconds")
        .avg()
        .gt(60)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "mongodb-atlas", type: "replication" })
    .annotations({
      summary: "Atlas replication lag is high",
      description:
        "Atlas cluster {{ $labels.cluster }} secondary lag is {{ $value }}s (>60s)",
    })
    .promql("mongodb_atlas_repl_oplog_lag_seconds > 60")
    .source("mongodb-atlas", "https://www.mongodb.com/docs/atlas/reference/alert-conditions/")
    .build(),

  AlertRuleBuilder.create("mongodb-atlas-low-oplog-window")
    .name("Atlas Low Oplog Window")
    .description("MongoDB Atlas oplog window is low — risk of replica resync")
    .category(RuleCategory.MONGODB_ATLAS, "replication")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("mongodb_atlas_oplog_window_hours")
        .last()
        .lt(1)
        .duration(DefaultDurations.LONG)
        .build(),
    )
    .labels({ component: "mongodb-atlas", type: "replication" })
    .annotations({
      summary: "Atlas oplog window is low",
      description:
        "Atlas cluster {{ $labels.cluster }} oplog window is {{ $value }}h (<1h)",
    })
    .promql("mongodb_atlas_oplog_window_hours < 1")
    .source("mongodb-atlas", "https://www.mongodb.com/docs/atlas/reference/alert-conditions/")
    .build(),

  // ==================== SATURATION ====================
  AlertRuleBuilder.create("mongodb-atlas-high-cpu")
    .name("Atlas High CPU")
    .description("MongoDB Atlas process CPU usage is high")
    .category(RuleCategory.MONGODB_ATLAS, "saturation")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("mongodb_atlas_system_cpu_user_percent")
        .avg()
        .gt(85)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "mongodb-atlas", type: "cpu" })
    .annotations({
      summary: "Atlas CPU usage is high",
      description:
        "Atlas cluster {{ $labels.cluster }} CPU is {{ $value }}% (>85%)",
    })
    .promql("mongodb_atlas_system_cpu_user_percent > 85")
    .source("mongodb-atlas", "https://www.mongodb.com/docs/atlas/reference/alert-conditions/")
    .build(),

  AlertRuleBuilder.create("mongodb-atlas-high-disk-usage")
    .name("Atlas High Disk Usage")
    .description("MongoDB Atlas disk space usage is high")
    .category(RuleCategory.MONGODB_ATLAS, "saturation")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("mongodb_atlas_disk_space_used_percent")
        .avg()
        .gt(85)
        .duration(DefaultDurations.LONG)
        .build(),
    )
    .labels({ component: "mongodb-atlas", type: "storage" })
    .annotations({
      summary: "Atlas disk usage is high",
      description:
        "Atlas cluster {{ $labels.cluster }} disk usage is {{ $value }}% (>85%)",
    })
    .promql("mongodb_atlas_disk_space_used_percent > 85")
    .source("mongodb-atlas", "https://www.mongodb.com/docs/atlas/reference/alert-conditions/")
    .build(),

  AlertRuleBuilder.create("mongodb-atlas-high-cache-dirty")
    .name("Atlas High Cache Dirty Ratio")
    .description("MongoDB Atlas WiredTiger cache dirty ratio is high")
    .category(RuleCategory.MONGODB_ATLAS, "saturation")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("mongodb_atlas_cache_dirty_percent")
        .avg()
        .gt(20)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "mongodb-atlas", type: "cache" })
    .annotations({
      summary: "Atlas cache dirty ratio is high",
      description:
        "Atlas cluster {{ $labels.cluster }} WiredTiger cache dirty ratio is {{ $value }}% (>20%)",
    })
    .promql("mongodb_atlas_cache_dirty_percent > 20")
    .source("mongodb-atlas", "https://www.mongodb.com/docs/atlas/reference/alert-conditions/")
    .build(),
];

MongoDBAtlasCategory.groups.forEach((group) => {
  group.rules = MongoDBAtlasRules.filter((rule) => rule.subcategory === group.id);
});
