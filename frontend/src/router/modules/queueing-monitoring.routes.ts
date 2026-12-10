import type { RouteRecordRaw } from "vue-router";

export const queueingMonitoringRoutes: RouteRecordRaw[] = [
  {
    path: "signals/queue/inventory",
    name: "QueueInventory",
    component: () => import("@/views/monitoring/queue/inventory/index.vue"),
    meta: { title: "Queue Inventory", icon: "carbon:inventory-management" },
  },
  {
    path: "signals/queue/kafka",
    name: "QueueKafkaOverview",
    component: () => import("@/views/monitoring/queue/kafka/OverviewView.vue"),
    meta: { title: "Kafka Monitoring", icon: "simple-icons:apachekafka" },
  },
  {
    path: "signals/queue/confluent-kafka",
    name: "QueueConfluentKafkaOverview",
    component: () =>
      import("@/views/monitoring/queue/confluent-kafka/OverviewView.vue"),
    meta: { title: "Confluent Kafka Monitoring", icon: "carbon:message-queue" },
  },
  {
    path: "signals/queue/rabbitmq",
    name: "QueueRabbitmqOverview",
    component: () => import("@/views/monitoring/queue/rabbitmq/OverviewView.vue"),
    meta: { title: "RabbitMQ Monitoring", icon: "simple-icons:rabbitmq" },
  },
  {
    path: "signals/queue/nats-core",
    name: "QueueNatsCoreOverview",
    component: () => import("@/views/monitoring/queue/nats-core/OverviewView.vue"),
    meta: { title: "NATS Core Monitoring", icon: "simple-icons:natsdotio" },
  },
  {
    path: "signals/queue/nats-jetstream",
    name: "QueueNatsJetstreamOverview",
    component: () => import("@/views/monitoring/queue/nats-jetstream/OverviewView.vue"),
    meta: { title: "NATS JetStream Monitoring", icon: "simple-icons:natsdotio" },
  },
  {
    path: "signals/queue/mqtt",
    name: "QueueMqttOverview",
    component: () => import("@/views/monitoring/queue/mqtt/OverviewView.vue"),
    meta: { title: "MQTT Monitoring", icon: "simple-icons:eclipsemosquitto" },
  },
  {
    path: "signals/queue/pub-sub",
    name: "QueuePubSubOverview",
    component: () => import("@/views/monitoring/queue/pub-sub/OverviewView.vue"),
    meta: { title: "Pub/Sub Monitoring", icon: "carbon:cloud" },
  },
  // Instance detail is now a RIGHT-PANEL drawer on the engine overview. The old
  // per-instance detail PAGE routes are kept (deep-link URLs stay alive) but
  // redirect to the overview with ?instance=<id>, which auto-opens the panel.
  {
    path: "signals/queue/kafka/:id",
    name: "QueueKafkaDetail",
    redirect: (to) => ({ name: "QueueKafkaOverview", query: { instance: String(to.params.id) } }),
  },
  {
    path: "signals/queue/confluent-kafka/:id",
    name: "QueueConfluentKafkaDetail",
    redirect: (to) => ({ name: "QueueConfluentKafkaOverview", query: { instance: String(to.params.id) } }),
  },
  {
    path: "signals/queue/rabbitmq/:id",
    name: "QueueRabbitmqDetail",
    redirect: (to) => ({ name: "QueueRabbitmqOverview", query: { instance: String(to.params.id) } }),
  },
  {
    path: "signals/queue/nats-core/:id",
    name: "QueueNatsCoreDetail",
    redirect: (to) => ({ name: "QueueNatsCoreOverview", query: { instance: String(to.params.id) } }),
  },
  {
    path: "signals/queue/nats-jetstream/:id",
    name: "QueueNatsJetstreamDetail",
    redirect: (to) => ({ name: "QueueNatsJetstreamOverview", query: { instance: String(to.params.id) } }),
  },
  {
    path: "signals/queue/mqtt/:id",
    name: "QueueMqttDetail",
    redirect: (to) => ({ name: "QueueMqttOverview", query: { instance: String(to.params.id) } }),
  },
  {
    path: "signals/queue/pub-sub/:id",
    name: "QueuePubSubDetail",
    redirect: (to) => ({ name: "QueuePubSubOverview", query: { instance: String(to.params.id) } }),
  },
];
