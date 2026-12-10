/**
 * Google Cloud Pub/Sub Alert Rules
 * @see https://cloud.google.com/pubsub/docs/monitoring
 */

import {
  AlertRuleTemplate,
  AlertRuleCategory,
  RuleCategory,
  DefaultDurations,
} from "../../types";
import { AlertRuleBuilder, ConditionBuilder } from "../../utils";

export const PubSubCategory: AlertRuleCategory = {
  metadata: {
    id: RuleCategory.PUBSUB,
    name: "Google Pub/Sub",
    description:
      "Monitor Google Cloud Pub/Sub backlog, delivery latency, ack deadlines, and errors",
    icon: "simple-icons:googlepubsub",
    exporter: "stackdriver-exporter",
    documentationUrl: "https://cloud.google.com/pubsub/docs/monitoring",
    ruleCount: 8,
  },
  groups: [
    {
      id: "backlog",
      name: "Backlog",
      description: "Undelivered messages and age",
      rules: [],
    },
    {
      id: "latency",
      name: "Latency",
      description: "Publish and ack latency",
      rules: [],
    },
    {
      id: "delivery",
      name: "Delivery",
      description: "Ack deadlines, dead letters, and push errors",
      rules: [],
    },
  ],
};

export const PubSubRules: AlertRuleTemplate[] = [
  // ==================== BACKLOG ====================
  AlertRuleBuilder.create("pubsub-undelivered-messages-high")
    .name("Pub/Sub Undelivered Messages High")
    .description("A Pub/Sub subscription has a high number of undelivered messages")
    .category(RuleCategory.PUBSUB, "backlog")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("pubsub_subscription_num_undelivered_messages")
        .max()
        .gt(10000)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "pubsub", type: "backlog" })
    .annotations({
      summary: "Pub/Sub undelivered messages high",
      description:
        "Subscription {{ $labels.subscription_id }} has {{ $value }} undelivered messages",
    })
    .promql(
      "max by (subscription_id) (pubsub_subscription_num_undelivered_messages) > 10000",
    )
    .source("stackdriver-exporter", "https://cloud.google.com/pubsub/docs/monitoring")
    .build(),

  AlertRuleBuilder.create("pubsub-oldest-unacked-age-high")
    .name("Pub/Sub Oldest Unacked Message Age High")
    .description("A Pub/Sub subscription's oldest unacknowledged message age is high")
    .category(RuleCategory.PUBSUB, "backlog")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("pubsub_subscription_oldest_unacked_message_age")
        .max()
        .gt(600)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "pubsub", type: "backlog" })
    .annotations({
      summary: "Pub/Sub oldest unacked message age high",
      description:
        "Subscription {{ $labels.subscription_id }} oldest unacked message is {{ $value }}s old",
    })
    .promql(
      "max by (subscription_id) (pubsub_subscription_oldest_unacked_message_age) > 600",
    )
    .source("stackdriver-exporter", "https://cloud.google.com/pubsub/docs/monitoring")
    .build(),

  AlertRuleBuilder.create("pubsub-backlog-bytes-high")
    .name("Pub/Sub Backlog Bytes High")
    .description("A Pub/Sub subscription backlog size in bytes is high")
    .category(RuleCategory.PUBSUB, "backlog")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("pubsub_subscription_backlog_bytes")
        .max()
        .gt(1073741824)
        .duration(DefaultDurations.LONG)
        .build(),
    )
    .labels({ component: "pubsub", type: "backlog" })
    .annotations({
      summary: "Pub/Sub backlog bytes high",
      description:
        "Subscription {{ $labels.subscription_id }} backlog is {{ $value }} bytes",
    })
    .promql("max by (subscription_id) (pubsub_subscription_backlog_bytes) > 1073741824")
    .source("stackdriver-exporter", "https://cloud.google.com/pubsub/docs/monitoring")
    .build(),

  // ==================== LATENCY ====================
  AlertRuleBuilder.create("pubsub-publish-latency-high")
    .name("Pub/Sub Publish Latency High")
    .description("Pub/Sub topic publish latency is high")
    .category(RuleCategory.PUBSUB, "latency")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("pubsub_topic_send_request_latencies")
        .p99()
        .gt(500)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "pubsub", type: "latency" })
    .annotations({
      summary: "Pub/Sub publish latency high",
      description:
        "Topic {{ $labels.topic_id }} p99 publish latency is {{ $value }}ms",
    })
    .promql(
      "histogram_quantile(0.99, sum(rate(pubsub_topic_send_request_latencies_bucket[5m])) by (le, topic_id)) > 500",
    )
    .source("stackdriver-exporter", "https://cloud.google.com/pubsub/docs/monitoring")
    .build(),

  AlertRuleBuilder.create("pubsub-ack-latency-high")
    .name("Pub/Sub Ack Latency High")
    .description("Pub/Sub subscription acknowledgement latency is high")
    .category(RuleCategory.PUBSUB, "latency")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("pubsub_subscription_ack_latencies")
        .p99()
        .gt(1000)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "pubsub", type: "latency" })
    .annotations({
      summary: "Pub/Sub ack latency high",
      description:
        "Subscription {{ $labels.subscription_id }} p99 ack latency is {{ $value }}ms",
    })
    .promql(
      "histogram_quantile(0.99, sum(rate(pubsub_subscription_ack_latencies_bucket[5m])) by (le, subscription_id)) > 1000",
    )
    .source("stackdriver-exporter", "https://cloud.google.com/pubsub/docs/monitoring")
    .build(),

  // ==================== DELIVERY ====================
  AlertRuleBuilder.create("pubsub-expired-ack-deadlines-high")
    .name("Pub/Sub Expired Ack Deadlines High")
    .description("Pub/Sub subscription is accumulating expired ack deadlines")
    .category(RuleCategory.PUBSUB, "delivery")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("pubsub_subscription_expired_ack_deadlines_count")
        .rate()
        .gt(10)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "pubsub", type: "delivery" })
    .annotations({
      summary: "Pub/Sub expired ack deadlines high",
      description:
        "Subscription {{ $labels.subscription_id }} has {{ $value }} expired ack deadlines/s — consumers too slow",
    })
    .promql("rate(pubsub_subscription_expired_ack_deadlines_count[5m]) > 10")
    .source("stackdriver-exporter", "https://cloud.google.com/pubsub/docs/monitoring")
    .build(),

  AlertRuleBuilder.create("pubsub-dead-letter-messages-high")
    .name("Pub/Sub Dead Letter Messages High")
    .description("Pub/Sub subscription is forwarding messages to a dead-letter topic at a high rate")
    .category(RuleCategory.PUBSUB, "delivery")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("pubsub_subscription_dead_letter_message_count")
        .rate()
        .gt(1)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "pubsub", type: "dead-letter" })
    .annotations({
      summary: "Pub/Sub dead letter messages high",
      description:
        "Subscription {{ $labels.subscription_id }} is forwarding {{ $value }} messages/s to its dead-letter topic",
    })
    .promql("rate(pubsub_subscription_dead_letter_message_count[5m]) > 1")
    .source("stackdriver-exporter", "https://cloud.google.com/pubsub/docs/monitoring")
    .build(),

  AlertRuleBuilder.create("pubsub-push-error-rate-high")
    .name("Pub/Sub Push Error Rate High")
    .description("Pub/Sub push subscription delivery is returning errors at a high rate")
    .category(RuleCategory.PUBSUB, "delivery")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("pubsub_subscription_push_request_count_error")
        .rate()
        .gt(1)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "pubsub", type: "push" })
    .annotations({
      summary: "Pub/Sub push error rate high",
      description:
        "Subscription {{ $labels.subscription_id }} push delivery error rate is {{ $value }}/s",
    })
    .promql(
      "sum by (subscription_id) (rate(pubsub_subscription_push_request_count{response_class=\"error\"}[5m])) > 1",
    )
    .source("stackdriver-exporter", "https://cloud.google.com/pubsub/docs/monitoring")
    .build(),
];

// Update category with rules
PubSubCategory.groups.forEach((group) => {
  group.rules = PubSubRules.filter((rule) => rule.subcategory === group.id);
});
