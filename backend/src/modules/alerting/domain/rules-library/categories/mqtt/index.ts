/**
 * MQTT Broker Alert Rules
 * @see https://www.mqtt.org/
 */

import {
  AlertRuleTemplate,
  AlertRuleCategory,
  RuleCategory,
  DefaultDurations,
} from "../../types";
import { AlertRuleBuilder, ConditionBuilder } from "../../utils";

export const MQTTCategory: AlertRuleCategory = {
  metadata: {
    id: RuleCategory.MQTT,
    name: "MQTT Broker",
    description:
      "Monitor MQTT broker availability, clients, message flow, subscriptions, and latency",
    icon: "simple-icons:mqtt",
    exporter: "mqtt_exporter",
    documentationUrl: "https://www.hivemq.com/docs/hivemq/latest/monitoring/",
    ruleCount: 8,
  },
  groups: [
    {
      id: "availability",
      name: "Availability",
      description: "Broker and client health",
      rules: [],
    },
    {
      id: "messages",
      name: "Messages",
      description: "Message flow and delivery",
      rules: [],
    },
    {
      id: "subscriptions",
      name: "Subscriptions",
      description: "Subscriptions and sessions",
      rules: [],
    },
  ],
};

export const MQTTRules: AlertRuleTemplate[] = [
  // ==================== AVAILABILITY ====================
  AlertRuleBuilder.create("mqtt-broker-down")
    .name("MQTT Broker Down")
    .description("MQTT broker is unreachable or not responding")
    .category(RuleCategory.MQTT, "availability")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("mqtt_broker_up")
        .last()
        .eq(0)
        .duration(DefaultDurations.SHORT)
        .build(),
    )
    .labels({ component: "mqtt", type: "availability" })
    .annotations({
      summary: "MQTT broker is down",
      description:
        "MQTT broker {{ $labels.instance }} has been unreachable for more than 1 minute",
    })
    .promql("mqtt_broker_up == 0")
    .source("mqtt_exporter", "https://github.com/hikhvar/mqtt2prometheus")
    .build(),

  AlertRuleBuilder.create("mqtt-connected-clients-high")
    .name("MQTT Connected Clients High")
    .description("MQTT broker has a high number of connected clients")
    .category(RuleCategory.MQTT, "availability")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("mqtt_connected_clients")
        .avg()
        .gt(10000)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "mqtt", type: "clients" })
    .annotations({
      summary: "MQTT connected clients high",
      description:
        "MQTT broker {{ $labels.instance }} has {{ $value }} connected clients",
    })
    .promql("mqtt_connected_clients > 10000")
    .source("mqtt_exporter", "https://github.com/hikhvar/mqtt2prometheus")
    .build(),

  // ==================== MESSAGES ====================
  AlertRuleBuilder.create("mqtt-dropped-messages-high")
    .name("MQTT High Dropped Messages Rate")
    .description("MQTT broker is dropping messages at a high rate")
    .category(RuleCategory.MQTT, "messages")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("mqtt_messages_dropped_total")
        .rate()
        .gt(1)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "mqtt", type: "messages" })
    .annotations({
      summary: "MQTT high dropped messages rate",
      description:
        "MQTT broker {{ $labels.instance }} is dropping {{ $value }} messages/s",
    })
    .promql("rate(mqtt_messages_dropped_total[5m]) > 1")
    .source("mqtt_exporter", "https://github.com/hikhvar/mqtt2prometheus")
    .build(),

  AlertRuleBuilder.create("mqtt-inflight-messages-high")
    .name("MQTT Inflight Messages High")
    .description("MQTT broker has a high number of in-flight (unacknowledged) messages")
    .category(RuleCategory.MQTT, "messages")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("mqtt_inflight_messages")
        .avg()
        .gt(10000)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "mqtt", type: "messages" })
    .annotations({
      summary: "MQTT inflight messages high",
      description:
        "MQTT broker {{ $labels.instance }} has {{ $value }} in-flight messages awaiting acknowledgement",
    })
    .promql("mqtt_inflight_messages > 10000")
    .source("mqtt_exporter", "https://github.com/hikhvar/mqtt2prometheus")
    .build(),

  AlertRuleBuilder.create("mqtt-message-rate-spike")
    .name("MQTT Message Rate Spike")
    .description("MQTT broker message send/receive rate has spiked")
    .category(RuleCategory.MQTT, "messages")
    .severity("info")
    .condition(
      ConditionBuilder.create()
        .metric("mqtt_messages_received_total")
        .rate()
        .gt(50000)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "mqtt", type: "traffic" })
    .annotations({
      summary: "MQTT message rate spike",
      description:
        "MQTT broker {{ $labels.instance }} is receiving {{ $value }} messages/s",
    })
    .promql("rate(mqtt_messages_received_total[5m]) > 50000")
    .source("mqtt_exporter", "https://github.com/hikhvar/mqtt2prometheus")
    .build(),

  AlertRuleBuilder.create("mqtt-publish-latency-high")
    .name("MQTT Publish Latency High")
    .description("MQTT broker publish latency is high")
    .category(RuleCategory.MQTT, "messages")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("mqtt_publish_latency_ms")
        .p99()
        .gt(200)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "mqtt", type: "latency" })
    .annotations({
      summary: "MQTT publish latency high",
      description:
        "MQTT broker {{ $labels.instance }} p99 publish latency is {{ $value }}ms",
    })
    .promql(
      "histogram_quantile(0.99, sum(rate(mqtt_publish_latency_ms_bucket[5m])) by (le)) > 200",
    )
    .source("mqtt_exporter", "https://github.com/hikhvar/mqtt2prometheus")
    .build(),

  // ==================== SUBSCRIPTIONS ====================
  AlertRuleBuilder.create("mqtt-subscriptions-high")
    .name("MQTT Subscriptions Count High")
    .description("MQTT broker has a high number of active subscriptions")
    .category(RuleCategory.MQTT, "subscriptions")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("mqtt_subscriptions_count")
        .avg()
        .gt(50000)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "mqtt", type: "subscriptions" })
    .annotations({
      summary: "MQTT subscriptions count high",
      description:
        "MQTT broker {{ $labels.instance }} has {{ $value }} active subscriptions",
    })
    .promql("mqtt_subscriptions_count > 50000")
    .source("mqtt_exporter", "https://github.com/hikhvar/mqtt2prometheus")
    .build(),

  AlertRuleBuilder.create("mqtt-retained-messages-high")
    .name("MQTT Retained Messages High")
    .description("MQTT broker has a high number of retained messages")
    .category(RuleCategory.MQTT, "subscriptions")
    .severity("info")
    .condition(
      ConditionBuilder.create()
        .metric("mqtt_retained_messages")
        .avg()
        .gt(100000)
        .duration(DefaultDurations.LONG)
        .build(),
    )
    .labels({ component: "mqtt", type: "retained" })
    .annotations({
      summary: "MQTT retained messages high",
      description:
        "MQTT broker {{ $labels.instance }} is holding {{ $value }} retained messages",
    })
    .promql("mqtt_retained_messages > 100000")
    .source("mqtt_exporter", "https://github.com/hikhvar/mqtt2prometheus")
    .build(),
];

// Update category with rules
MQTTCategory.groups.forEach((group) => {
  group.rules = MQTTRules.filter((rule) => rule.subcategory === group.id);
});
