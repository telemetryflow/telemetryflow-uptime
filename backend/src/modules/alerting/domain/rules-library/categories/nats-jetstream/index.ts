/**
 * NATS JetStream Alert Rules
 * Streams and consumers persistence layer of NATS
 * @see https://docs.nats.io/running-a-nats-service/configuration/monitoring
 */

import {
  AlertRuleTemplate,
  AlertRuleCategory,
  RuleCategory,
  DefaultDurations,
} from "../../types";
import { AlertRuleBuilder, ConditionBuilder } from "../../utils";

export const NATSJetStreamCategory: AlertRuleCategory = {
  metadata: {
    id: RuleCategory.NATS_JETSTREAM,
    name: "NATS JetStream",
    description:
      "Monitor NATS JetStream streams, consumers, storage, and delivery health",
    icon: "simple-icons:natsdotio",
    exporter: "prometheus-nats-exporter",
    documentationUrl:
      "https://docs.nats.io/running-a-nats-service/configuration/monitoring",
    ruleCount: 8,
  },
  groups: [
    {
      id: "availability",
      name: "Availability",
      description: "Server and API health",
      rules: [],
    },
    {
      id: "consumers",
      name: "Consumers",
      description: "Consumer pending and delivery",
      rules: [],
    },
    {
      id: "streams",
      name: "Streams",
      description: "Stream storage and capacity",
      rules: [],
    },
  ],
};

export const NATSJetStreamRules: AlertRuleTemplate[] = [
  // ==================== AVAILABILITY ====================
  AlertRuleBuilder.create("nats-jetstream-server-down")
    .name("NATS JetStream Server Down")
    .description("NATS JetStream server is unreachable or JetStream is disabled")
    .category(RuleCategory.NATS_JETSTREAM, "availability")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("nats_jetstream_up")
        .last()
        .eq(0)
        .duration(DefaultDurations.SHORT)
        .build(),
    )
    .labels({ component: "nats-jetstream", type: "availability" })
    .annotations({
      summary: "NATS JetStream server is down",
      description:
        "NATS JetStream server {{ $labels.instance }} has been unreachable for more than 1 minute",
    })
    .promql("nats_jetstream_up == 0")
    .source("prometheus-nats-exporter", "https://github.com/nats-io/prometheus-nats-exporter")
    .build(),

  AlertRuleBuilder.create("nats-jetstream-api-errors")
    .name("NATS JetStream API Errors")
    .description("NATS JetStream API is returning errors at a high rate")
    .category(RuleCategory.NATS_JETSTREAM, "availability")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("nats_jetstream_api_errors_total")
        .rate()
        .gt(1)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "nats-jetstream", type: "errors" })
    .annotations({
      summary: "NATS JetStream API errors high",
      description:
        "NATS JetStream server {{ $labels.instance }} API error rate is {{ $value }}/s",
    })
    .promql("rate(nats_jetstream_api_errors_total[5m]) > 1")
    .source("prometheus-nats-exporter", "https://github.com/nats-io/prometheus-nats-exporter")
    .build(),

  // ==================== CONSUMERS ====================
  AlertRuleBuilder.create("nats-jetstream-consumer-pending-high")
    .name("NATS JetStream Consumer Pending High")
    .description("A NATS JetStream consumer has a high number of pending messages")
    .category(RuleCategory.NATS_JETSTREAM, "consumers")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("nats_jetstream_consumer_num_pending")
        .max()
        .gt(100000)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "nats-jetstream", type: "consumer" })
    .annotations({
      summary: "NATS JetStream consumer pending high",
      description:
        "Consumer {{ $labels.consumer }} on stream {{ $labels.stream }} has {{ $value }} pending messages",
    })
    .promql("max by (stream, consumer) (nats_jetstream_consumer_num_pending) > 100000")
    .source("prometheus-nats-exporter", "https://github.com/nats-io/prometheus-nats-exporter")
    .build(),

  AlertRuleBuilder.create("nats-jetstream-redelivered-high")
    .name("NATS JetStream High Redelivery Rate")
    .description("A NATS JetStream consumer is redelivering messages at a high rate")
    .category(RuleCategory.NATS_JETSTREAM, "consumers")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("nats_jetstream_consumer_num_redelivered")
        .rate()
        .gt(10)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "nats-jetstream", type: "redelivery" })
    .annotations({
      summary: "NATS JetStream high redelivery rate",
      description:
        "Consumer {{ $labels.consumer }} on stream {{ $labels.stream }} is redelivering {{ $value }} messages/s",
    })
    .promql("rate(nats_jetstream_consumer_num_redelivered[5m]) > 10")
    .source("prometheus-nats-exporter", "https://github.com/nats-io/prometheus-nats-exporter")
    .build(),

  AlertRuleBuilder.create("nats-jetstream-ack-pending-high")
    .name("NATS JetStream Ack Pending High")
    .description("A NATS JetStream consumer has a high number of unacknowledged messages")
    .category(RuleCategory.NATS_JETSTREAM, "consumers")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("nats_jetstream_consumer_num_ack_pending")
        .max()
        .gt(10000)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "nats-jetstream", type: "consumer" })
    .annotations({
      summary: "NATS JetStream ack pending high",
      description:
        "Consumer {{ $labels.consumer }} on stream {{ $labels.stream }} has {{ $value }} messages pending acknowledgement",
    })
    .promql("max by (stream, consumer) (nats_jetstream_consumer_num_ack_pending) > 10000")
    .source("prometheus-nats-exporter", "https://github.com/nats-io/prometheus-nats-exporter")
    .build(),

  // ==================== STREAMS ====================
  AlertRuleBuilder.create("nats-jetstream-storage-high")
    .name("NATS JetStream Storage Usage High")
    .description("NATS JetStream stream storage (memory + file) usage is high")
    .category(RuleCategory.NATS_JETSTREAM, "streams")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("nats_jetstream_storage_used_ratio")
        .avg()
        .gt(85)
        .duration(DefaultDurations.LONG)
        .build(),
    )
    .labels({ component: "nats-jetstream", type: "storage" })
    .annotations({
      summary: "NATS JetStream storage usage high",
      description:
        "NATS JetStream server {{ $labels.instance }} is using {{ $value }}% of its configured storage",
    })
    .promql(
      "(nats_jetstream_storage_bytes + nats_jetstream_memory_bytes) / nats_jetstream_max_storage_bytes * 100 > 85",
    )
    .source("prometheus-nats-exporter", "https://github.com/nats-io/prometheus-nats-exporter")
    .build(),

  AlertRuleBuilder.create("nats-jetstream-stream-messages-near-limit")
    .name("NATS JetStream Stream Messages Near Limit")
    .description("A NATS JetStream stream message count is approaching max_msgs")
    .category(RuleCategory.NATS_JETSTREAM, "streams")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("nats_jetstream_stream_messages_ratio")
        .avg()
        .gt(90)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "nats-jetstream", type: "capacity" })
    .annotations({
      summary: "NATS JetStream stream messages near limit",
      description:
        "Stream {{ $labels.stream }} is at {{ $value }}% of its max_msgs limit",
    })
    .promql(
      "nats_jetstream_stream_total_messages / nats_jetstream_stream_max_messages * 100 > 90",
    )
    .source("prometheus-nats-exporter", "https://github.com/nats-io/prometheus-nats-exporter")
    .build(),

  AlertRuleBuilder.create("nats-jetstream-lost-messages")
    .name("NATS JetStream Lost Messages")
    .description("A NATS JetStream stream reported lost or dropped messages")
    .category(RuleCategory.NATS_JETSTREAM, "streams")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("nats_jetstream_stream_lost_messages")
        .rate()
        .gt(0)
        .duration(DefaultDurations.SHORT)
        .build(),
    )
    .labels({ component: "nats-jetstream", type: "data-loss" })
    .annotations({
      summary: "NATS JetStream lost messages",
      description:
        "Stream {{ $labels.stream }} reported {{ $value }} lost messages/s — data loss detected",
    })
    .promql("rate(nats_jetstream_stream_lost_messages[5m]) > 0")
    .source("prometheus-nats-exporter", "https://github.com/nats-io/prometheus-nats-exporter")
    .build(),
];

// Update category with rules
NATSJetStreamCategory.groups.forEach((group) => {
  group.rules = NATSJetStreamRules.filter(
    (rule) => rule.subcategory === group.id,
  );
});
