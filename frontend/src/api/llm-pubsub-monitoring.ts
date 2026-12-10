/**
 * LLM Mock Data — Pub/Sub Monitoring (Redis Pub/Sub, MQTT, Google Pub/Sub)
 */

export const PUBSUB_REDIS_MOCK_DATA = [
  {
    question: "Are there any dead channels in Redis Pub/Sub?",
    answer: `Detected 2 dead channels (publishers active, 0 subscribers):\n1. \`events.user.signup\` — 45 msgs/min published, 0 subscribers. Last subscriber disconnected 2 hours ago.\n2. \`alerts.critical\` — 8 msgs/min published, 0 subscribers. Last subscriber disconnected 35 min ago.\n\nThese messages are being published but nobody is receiving them. Root cause: The notification-service pods that subscribe to these channels were scaled down during maintenance but not restored. Recommend: (1) Restart notification-service pods, (2) Set up alerting for dead channels, (3) Consider using Redis Streams instead of Pub/Sub for guaranteed delivery.`,
  },
  {
    question: "Show me Pub/Sub throughput analytics",
    answer: `Total active channels: 45. Total subscribers: 128. Publish rate: 2,850 msgs/sec. Delivery rate: 2,812 msgs/sec (98.7% delivery success). Average fan-out: 2.8 subscribers per message. Top channels by volume:\n1. \`metrics.ingest\` — 1,200 msgs/sec, 8 subscribers\n2. \`logs.stream\` — 850 msgs/sec, 3 subscribers\n3. \`events.orders\` — 420 msgs/sec, 12 subscribers\n4. \`notifications.push\` — 180 msgs/sec, 5 subscribers\n\nAverage delivery latency: 0.8ms (P99: 3.2ms). No delivery failures detected.`,
  },
];

export const PUBSUB_REDIS_CONVERSATION_TITLES = ["Dead Channel Detection", "Throughput Analytics", "Subscriber Health"];

export const PUBSUB_MQTT_MOCK_DATA = [
  {
    question: "How many MQTT clients are connected?",
    answer: `Current connections: 8,450 (max capacity: 10,000, 84.5% utilized). Connection rate: 15/sec, Disconnection rate: 12/sec (net positive growth). Average session duration: 4.2 hours. Clean sessions: 6,200 (73%), Persistent sessions: 2,250 (27%). QoS distribution: QoS0=68%, QoS1=27%, QoS2=5%. Total subscriptions: 12,800 across 3,200 unique topics. Retained messages: 450. No connection floods or abnormal disconnect patterns detected.`,
  },
  {
    question: "Show MQTT topic analytics",
    answer: `Top 5 topics by message rate:\n1. \`sensors/temperature/+\` — 4,200 msgs/sec, 850 subscribers\n2. \`sensors/humidity/+\` — 1,800 msgs/sec, 420 subscribers\n3. \`devices/+/status\` — 950 msgs/sec, 280 subscribers\n4. \`commands/+/control\` — 120 msgs/sec, 1,200 subscribers\n5. \`alerts/+/critical\` — 8 msgs/sec, 450 subscribers\n\nTotal broker throughput: 8,500 msgs/sec in, 7,100 msgs/sec out. Topic hierarchy depth averages 3 levels. Wildcard subscriptions: 1,200 (9.4%). No abnormal topic patterns detected.`,
  },
];

export const PUBSUB_MQTT_CONVERSATION_TITLES = ["Connection Analysis", "Topic Analytics", "QoS Distribution", "Session Health"];

export const PUBSUB_GOOGLE_MOCK_DATA = [
  {
    question: "What's the subscription lag on Google Pub/Sub?",
    answer: `Consumer lag analysis for project \`production-12345\`:\n\n1. \`telemetry-metrics-subscription\` — 850 unacked messages, oldest: 12s (healthy)\n2. \`order-events-subscription\` — 3,200 unacked messages, oldest: 45s (elevated)\n3. \`user-activity-subscription\` — 12,500 unacked messages, oldest: 180s (WARNING — exceeding 60s SLO)\n4. \`payment-events-subscription\` — 45 unacked messages, oldest: 2s (healthy)\n\nThe \`user-activity-subscription\` has growing lag. Dead letter queue: 8 messages (from payment-events). DLQ growth rate: 0.5/min. Recommend: (1) Scale user-activity consumer pods, (2) Review ack deadline (currently 10s, may need 30s for slow processing), (3) Investigate the 8 DLQ messages for processing errors.`,
  },
  {
    question: "Show me Google Pub/Sub topic statistics",
    answer: `Topic statistics for project \`production-12345\`:\n\n1. \`telemetry-metrics\` — 12,500 msgs/min, avg 1.2KB/msg, 4 subscriptions\n2. \`order-events\` — 850 msgs/min, avg 2.8KB/msg, 5 subscriptions\n3. \`user-activity\` — 3,200 msgs/min, avg 0.4KB/msg, 3 subscriptions\n4. \`payment-events\` — 420 msgs/min, avg 4.5KB/msg, 6 subscriptions\n\nTotal: 16,970 msgs/min, ~32KB/sec. No message size anomalies. All topics have at least 2 subscriptions for redundancy. Streaming pull requests: 145/sec. Push request latency: P50=8ms, P99=25ms. No throttling detected.`,
  },
];

export const PUBSUB_GOOGLE_CONVERSATION_TITLES = ["Subscription Lag Analysis", "Topic Statistics", "DLQ Monitoring", "Throughput Trends"];
