/**
 * Queue monitoring permission definitions.
 *
 * Covers: Kafka, Confluent Kafka, RabbitMQ, NATS Core, NATS JetStream.
 */

import type { PermissionDef } from "./core-iam";

export const monitoringQueuePermissions: PermissionDef[] = [
  // Queue Monitoring - Kafka
  {
    name: "monitoring:queue-kafka:read",
    description: "View Kafka queue monitoring",
    resource: "monitoring:queue-kafka",
    action: "read",
  },
  {
    name: "monitoring:queue-kafka:write",
    description: "Configure Kafka queue monitoring",
    resource: "monitoring:queue-kafka",
    action: "write",
  },
  {
    name: "monitoring:queue-kafka:delete",
    description: "Delete Kafka queue instances",
    resource: "monitoring:queue-kafka",
    action: "delete",
  },

  // Queue Monitoring - Confluent Kafka
  {
    name: "monitoring:queue-confluent-kafka:read",
    description: "View Confluent Kafka monitoring",
    resource: "monitoring:queue-confluent-kafka",
    action: "read",
  },
  {
    name: "monitoring:queue-confluent-kafka:write",
    description: "Configure Confluent Kafka monitoring",
    resource: "monitoring:queue-confluent-kafka",
    action: "write",
  },
  {
    name: "monitoring:queue-confluent-kafka:delete",
    description: "Delete Confluent Kafka instances",
    resource: "monitoring:queue-confluent-kafka",
    action: "delete",
  },

  // Queue Monitoring - RabbitMQ
  {
    name: "monitoring:queue-rabbitmq:read",
    description: "View RabbitMQ monitoring",
    resource: "monitoring:queue-rabbitmq",
    action: "read",
  },
  {
    name: "monitoring:queue-rabbitmq:write",
    description: "Configure RabbitMQ monitoring",
    resource: "monitoring:queue-rabbitmq",
    action: "write",
  },
  {
    name: "monitoring:queue-rabbitmq:delete",
    description: "Delete RabbitMQ instances",
    resource: "monitoring:queue-rabbitmq",
    action: "delete",
  },

  // Queue Monitoring - NATS Core
  {
    name: "monitoring:queue-nats-core:read",
    description: "View NATS Core monitoring",
    resource: "monitoring:queue-nats-core",
    action: "read",
  },
  {
    name: "monitoring:queue-nats-core:write",
    description: "Configure NATS Core monitoring",
    resource: "monitoring:queue-nats-core",
    action: "write",
  },
  {
    name: "monitoring:queue-nats-core:delete",
    description: "Delete NATS Core instances",
    resource: "monitoring:queue-nats-core",
    action: "delete",
  },

  // Queue Monitoring - NATS JetStream
  {
    name: "monitoring:queue-nats-jetstream:read",
    description: "View NATS JetStream monitoring",
    resource: "monitoring:queue-nats-jetstream",
    action: "read",
  },
  {
    name: "monitoring:queue-nats-jetstream:write",
    description: "Configure NATS JetStream monitoring",
    resource: "monitoring:queue-nats-jetstream",
    action: "write",
  },
  {
    name: "monitoring:queue-nats-jetstream:delete",
    description: "Delete NATS JetStream instances",
    resource: "monitoring:queue-nats-jetstream",
    action: "delete",
  },

  // Queue Monitoring - MQTT
  {
    name: "monitoring:queue-mqtt:read",
    description: "View MQTT monitoring",
    resource: "monitoring:queue-mqtt",
    action: "read",
  },
  {
    name: "monitoring:queue-mqtt:write",
    description: "Configure MQTT monitoring",
    resource: "monitoring:queue-mqtt",
    action: "write",
  },
  {
    name: "monitoring:queue-mqtt:delete",
    description: "Delete MQTT instances",
    resource: "monitoring:queue-mqtt",
    action: "delete",
  },

  // Queue Monitoring - Pub/Sub
  {
    name: "monitoring:queue-pubsub:read",
    description: "View Pub/Sub monitoring",
    resource: "monitoring:queue-pubsub",
    action: "read",
  },
  {
    name: "monitoring:queue-pubsub:write",
    description: "Configure Pub/Sub monitoring",
    resource: "monitoring:queue-pubsub",
    action: "write",
  },
  {
    name: "monitoring:queue-pubsub:delete",
    description: "Delete Pub/Sub instances",
    resource: "monitoring:queue-pubsub",
    action: "delete",
  },
];
