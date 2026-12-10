/**
 * Confluent Kafka Alert Rules
 * Base Apache Kafka alerting plus Confluent Cloud signals
 * @see https://docs.confluent.io/cloud/current/monitoring/metrics-api.html
 */

import {
  AlertRuleTemplate,
  AlertRuleCategory,
  RuleCategory,
  DefaultDurations,
} from "../../types";
import { AlertRuleBuilder, ConditionBuilder } from "../../utils";

export const ConfluentKafkaCategory: AlertRuleCategory = {
  metadata: {
    id: RuleCategory.CONFLUENT_KAFKA,
    name: "Confluent Kafka",
    description:
      "Monitor Confluent Kafka brokers, partitions, consumer lag, controller, and storage",
    icon: "simple-icons:apachekafka",
    exporter: "confluent-cloud-metrics",
    documentationUrl:
      "https://docs.confluent.io/cloud/current/monitoring/metrics-api.html",
    ruleCount: 9,
  },
  groups: [
    {
      id: "availability",
      name: "Availability",
      description: "Broker and controller health",
      rules: [],
    },
    {
      id: "partitions",
      name: "Partitions",
      description: "Replication and partition health",
      rules: [],
    },
    {
      id: "consumers",
      name: "Consumers",
      description: "Consumer group lag",
      rules: [],
    },
    {
      id: "performance",
      name: "Performance",
      description: "Latency, storage, and errors",
      rules: [],
    },
  ],
};

export const ConfluentKafkaRules: AlertRuleTemplate[] = [
  // ==================== AVAILABILITY ====================
  AlertRuleBuilder.create("confluent-kafka-broker-down")
    .name("Confluent Kafka Broker Down")
    .description("A Confluent Kafka broker is unreachable")
    .category(RuleCategory.CONFLUENT_KAFKA, "availability")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("kafka_broker_up")
        .last()
        .eq(0)
        .duration(DefaultDurations.SHORT)
        .build(),
    )
    .labels({ component: "confluent-kafka", type: "availability" })
    .annotations({
      summary: "Confluent Kafka broker is down",
      description:
        "Confluent Kafka broker {{ $labels.instance }} has been unreachable for more than 1 minute",
    })
    .promql("kafka_broker_up == 0")
    .source("confluent-cloud-metrics", "https://docs.confluent.io/cloud/current/monitoring/metrics-api.html")
    .build(),

  AlertRuleBuilder.create("confluent-kafka-no-active-controller")
    .name("Confluent Kafka No Active Controller")
    .description("Confluent Kafka cluster has no active controller or more than one")
    .category(RuleCategory.CONFLUENT_KAFKA, "availability")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("kafka_controller_active_count")
        .sum()
        .neq(1)
        .duration(DefaultDurations.SHORT)
        .build(),
    )
    .labels({ component: "confluent-kafka", type: "controller" })
    .annotations({
      summary: "Confluent Kafka active controller count abnormal",
      description:
        "Confluent Kafka cluster has {{ $value }} active controllers (expected exactly 1)",
    })
    .promql("sum(kafka_controller_kafkacontroller_activecontrollercount) != 1")
    .source("confluent-cloud-metrics", "https://docs.confluent.io/cloud/current/monitoring/metrics-api.html")
    .build(),

  // ==================== PARTITIONS ====================
  AlertRuleBuilder.create("confluent-kafka-under-replicated-partitions")
    .name("Confluent Kafka Under-Replicated Partitions")
    .description("Confluent Kafka has under-replicated partitions")
    .category(RuleCategory.CONFLUENT_KAFKA, "partitions")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("kafka_under_replicated_partitions")
        .sum()
        .gt(0)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "confluent-kafka", type: "replication" })
    .annotations({
      summary: "Confluent Kafka under-replicated partitions",
      description:
        "Confluent Kafka cluster has {{ $value }} under-replicated partitions",
    })
    .promql("sum(kafka_server_replicamanager_underreplicatedpartitions) > 0")
    .source("confluent-cloud-metrics", "https://docs.confluent.io/cloud/current/monitoring/metrics-api.html")
    .build(),

  AlertRuleBuilder.create("confluent-kafka-offline-partitions")
    .name("Confluent Kafka Offline Partitions")
    .description("Confluent Kafka has offline partitions with no available leader")
    .category(RuleCategory.CONFLUENT_KAFKA, "partitions")
    .severity("critical")
    .condition(
      ConditionBuilder.create()
        .metric("kafka_offline_partitions_count")
        .sum()
        .gt(0)
        .duration(DefaultDurations.SHORT)
        .build(),
    )
    .labels({ component: "confluent-kafka", type: "partitions" })
    .annotations({
      summary: "Confluent Kafka offline partitions",
      description:
        "Confluent Kafka cluster has {{ $value }} offline partitions — data unavailable",
    })
    .promql("sum(kafka_controller_kafkacontroller_offlinepartitionscount) > 0")
    .source("confluent-cloud-metrics", "https://docs.confluent.io/cloud/current/monitoring/metrics-api.html")
    .build(),

  AlertRuleBuilder.create("confluent-kafka-partition-count-near-limit")
    .name("Confluent Kafka Partition Count Near Limit")
    .description("Confluent Cloud cluster partition count is approaching its limit")
    .category(RuleCategory.CONFLUENT_KAFKA, "partitions")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("confluent_kafka_partition_usage_ratio")
        .avg()
        .gt(85)
        .duration(DefaultDurations.LONG)
        .build(),
    )
    .labels({ component: "confluent-kafka", type: "capacity" })
    .annotations({
      summary: "Confluent Kafka partition count near limit",
      description:
        "Confluent Cloud cluster {{ $labels.cluster_id }} is using {{ $value }}% of its partition limit",
    })
    .promql(
      "confluent_kafka_server_partition_count / confluent_kafka_server_cluster_load_partition_limit * 100 > 85",
    )
    .source("confluent-cloud-metrics", "https://docs.confluent.io/cloud/current/monitoring/metrics-api.html")
    .build(),

  // ==================== CONSUMERS ====================
  AlertRuleBuilder.create("confluent-kafka-consumer-lag-high")
    .name("Confluent Kafka Consumer Group Lag High")
    .description("A Confluent Kafka consumer group has high lag")
    .category(RuleCategory.CONFLUENT_KAFKA, "consumers")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("kafka_consumergroup_lag")
        .max()
        .gt(100000)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "confluent-kafka", type: "consumer-lag" })
    .annotations({
      summary: "Confluent Kafka consumer group lag high",
      description:
        "Consumer group {{ $labels.consumergroup }} has {{ $value }} messages of lag",
    })
    .promql("max by (consumergroup) (kafka_consumergroup_lag) > 100000")
    .source("confluent-cloud-metrics", "https://docs.confluent.io/cloud/current/monitoring/metrics-api.html")
    .build(),

  // ==================== PERFORMANCE ====================
  AlertRuleBuilder.create("confluent-kafka-request-latency-high")
    .name("Confluent Kafka Request Latency High")
    .description("Confluent Kafka request p99 latency is high")
    .category(RuleCategory.CONFLUENT_KAFKA, "performance")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("kafka_request_latency_p99_ms")
        .p99()
        .gt(500)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "confluent-kafka", type: "latency" })
    .annotations({
      summary: "Confluent Kafka request latency high",
      description:
        "Confluent Kafka broker {{ $labels.instance }} p99 request latency is {{ $value }}ms",
    })
    .promql(
      "histogram_quantile(0.99, sum(rate(kafka_network_requestmetrics_totaltimems_bucket[5m])) by (le)) > 500",
    )
    .source("confluent-cloud-metrics", "https://docs.confluent.io/cloud/current/monitoring/metrics-api.html")
    .build(),

  AlertRuleBuilder.create("confluent-kafka-storage-high")
    .name("Confluent Kafka Storage Usage High")
    .description("Confluent Kafka broker log storage usage is high")
    .category(RuleCategory.CONFLUENT_KAFKA, "performance")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("confluent_kafka_storage_used_ratio")
        .avg()
        .gt(80)
        .duration(DefaultDurations.LONG)
        .build(),
    )
    .labels({ component: "confluent-kafka", type: "storage" })
    .annotations({
      summary: "Confluent Kafka storage usage high",
      description:
        "Confluent Kafka cluster {{ $labels.cluster_id }} is using {{ $value }}% of retained storage",
    })
    .promql(
      "confluent_kafka_server_retained_bytes / confluent_kafka_server_cluster_load_storage_limit * 100 > 80",
    )
    .source("confluent-cloud-metrics", "https://docs.confluent.io/cloud/current/monitoring/metrics-api.html")
    .build(),

  AlertRuleBuilder.create("confluent-kafka-produce-error-rate")
    .name("Confluent Kafka Produce Error Rate High")
    .description("Confluent Kafka produce/fetch request error rate is elevated")
    .category(RuleCategory.CONFLUENT_KAFKA, "performance")
    .severity("warning")
    .condition(
      ConditionBuilder.create()
        .metric("kafka_produce_errors_total")
        .rate()
        .gt(1)
        .duration(DefaultDurations.MEDIUM)
        .build(),
    )
    .labels({ component: "confluent-kafka", type: "errors" })
    .annotations({
      summary: "Confluent Kafka produce error rate high",
      description:
        "Confluent Kafka broker {{ $labels.instance }} produce error rate is {{ $value }}/s",
    })
    .promql("rate(kafka_server_brokertopicmetrics_failedproducerequests_total[5m]) > 1")
    .source("confluent-cloud-metrics", "https://docs.confluent.io/cloud/current/monitoring/metrics-api.html")
    .build(),
];

// Update category with rules
ConfluentKafkaCategory.groups.forEach((group) => {
  group.rules = ConfluentKafkaRules.filter(
    (rule) => rule.subcategory === group.id,
  );
});
