/**
 * LLM Mock Data — Queueing Monitoring (Kafka, Confluent Kafka, RabbitMQ)
 */

export const QUEUEING_KAFKA_MOCK_DATA = [
  {
    question: "Why is Kafka consumer lag increasing?",
    answer: `Consumer group \`telemetry-processor\` on topic \`telemetry.metrics\` has lag of 12,500 messages, up from 2,000 in the last 30 minutes. The consumer is processing at 8,200 msgs/sec but production rate is 12,500 msgs/sec — the consumer cannot keep up. Root cause: Consumer instance \`consumer-3\` went offline at 14:22 UTC (crashloop), reducing parallelism from 4 to 3 consumers across 12 partitions. Recommend: (1) Restart the crashed consumer pod, (2) Consider scaling to 6 consumers to handle peak load, (3) Review consumer processing logic for bottlenecks — the avg processing time per message increased from 0.8ms to 1.2ms.`,
  },
  {
    question: "Are there any under-replicated partitions?",
    answer: `Currently 0 under-replicated partitions across all 6 topics (48 total partitions). All 3 brokers are online with ISR (In-Sync Replicas) matching the replication factor of 3 for all partitions. Active controller is broker-1. No offline partitions detected. Cluster is fully healthy.`,
  },
  {
    question: "Show me Kafka topic throughput analysis",
    answer: `Top 3 topics by throughput:\n1. \`telemetry.metrics\` — 12,500 msgs/sec, 18MB/sec (68% of total traffic)\n2. \`telemetry.logs\` — 4,200 msgs/sec, 12MB/sec (23% of total)\n3. \`user.activity\` — 3,200 msgs/sec, 1.2MB/sec (7%)\n\nTotal cluster throughput: 18,500 msgs/sec, 34MB/sec. Disk usage: 120GB (45% of 250GB retention). No topics are near partition or size limits. The \`orders.events\` topic has an uneven partition distribution — partition-3 handles 45% of traffic while others handle ~18% each. Consider increasing partition count from 4 to 8 for better load distribution.`,
  },
  {
    question: "Is Kafka broker request latency normal?",
    answer: `Average request latency is 5.2ms (P50: 3.1ms, P95: 12.5ms, P99: 28ms). This is within normal range for a 3-broker cluster handling 18,500 msgs/sec. Network processor idle is 85% (healthy). Request queue size averages 45 items. No GC pauses detected on any broker. However, broker-3 shows slightly higher P99 latency (35ms vs 25ms on others) — likely due to co-location with a ClickHouse instance competing for disk I/O.`,
  },
];

export const QUEUEING_KAFKA_CONVERSATION_TITLES = [
  "Consumer Lag Investigation",
  "Partition Health Check",
  "Topic Throughput Analysis",
  "Broker Performance",
];

export const CONFLUENT_KAFKA_MOCK_DATA = [
  {
    question: "How is Confluent Platform performing?",
    answer: `Confluent Platform 7.6.0 is running across 5 brokers with 3 Schema Registry instances, 12 Connect connectors (48 tasks), and 8 active ksqlDB queries. Total throughput: 32,000 msgs/sec. No under-replicated partitions. Schema Registry has 145 schemas registered (latest: orders-v3.avsc). Connect has 0 failed tasks. ksqlDB processing latency: P50=2ms, P99=15ms. 3 cluster links are active (2 to Confluent Cloud, 1 to on-prem DR). License expires in 45 days — renewal recommended.`,
  },
  {
    question: "Show me Schema Registry compatibility status",
    answer: `Schema Registry has 145 registered schemas across 38 subjects. Latest additions: \`orders-v3\` (BACKWARD compatible), \`user.profile-v2\` (FULL compatible). Compatibility check: 0 violations in last 30 days. Most active subject: \`telemetry.metric\` with 22 versions. The \`payment.transaction\` schema has a pending migration from v4→v5 requiring consumer application updates before deployment. Recommend: ensure all consumers are updated before registering v5.`,
  },
  {
    question: "Are Kafka Connect connectors healthy?",
    answer: `All 12 connectors are RUNNING with 48 active tasks (0 failed). Connector types: 4 JDBC Source (MySQL→Kafka), 3 Elasticsearch Sink (Kafka→ES), 2 S3 Sink (Kafka→S3), 2 HTTP Source, 1 MQTT Source. Task distribution is balanced (4 tasks/connector). No rebalances in last 24 hours. The JDBC Source connector \`mysql-orders-source\` has the highest task latency (P99: 45ms) due to incremental query mode. Consider increasing \`batch.max.rows\` from 500 to 2000 for better throughput.`,
  },
];

export const CONFLUENT_KAFKA_CONVERSATION_TITLES = [
  "Confluent Platform Health",
  "Schema Registry Analysis",
  "Connect Connector Status",
  "ksqlDB Query Performance",
  "Cluster Link Status",
];

export const RABBITMQ_MOCK_DATA = [
  {
    question: "Why are messages accumulating in RabbitMQ queues?",
    answer: `Queue \`telemetry.logs.process\` has 3,200 messages ready (up from 200 in 15 min). Consumer count dropped from 4 to 2 at 14:15 UTC. Publish rate: 1,800 msgs/sec, Deliver rate: 1,650 msgs/sec — consumers are keeping up but only barely. The 2 missing consumers crashed due to OOMKill (container memory limit too low at 256Mi). Recommend: (1) Restart consumer pods with higher memory limit (512Mi), (2) Scale to 6 consumers to handle peak, (3) Consider dead-lettering messages older than 5 minutes to prevent unbounded queue growth.`,
  },
  {
    question: "Is RabbitMQ cluster healthy?",
    answer: `Cluster: 3 nodes (rabbitmq-1, rabbitmq-2, rabbitmq-3), all in \`running\` state. Disk free: 45GB/node (alarm threshold: 5GB). Memory: 2.8GB/8GB per node (no memory alarms). 0 network partitions detected. 145 connections, 420 channels, 85 queues. The dead-letter queue has 3 messages (all from \`payments.verify\` queue in last hour). Overall cluster health: GREEN. No partition or alarm events in last 7 days.`,
  },
  {
    question: "Show me RabbitMQ consumer performance",
    answer: `Consumer performance summary across top queues:\n1. \`telemetry.metrics.ingest\` — 8 consumers, 4,200 pub/s, 3,950 deliver/s (94% keep-up rate)\n2. \`orders.processing\` — 12 consumers, 450 pub/s, 448 deliver/s (99.6% — excellent)\n3. \`payments.verify\` — 6 consumers, 280 pub/s, 275 deliver/s (98.2%)\n4. \`telemetry.logs.process\` — 2 consumers (should be 4), 1,800 pub/s, 1,650 deliver/s (91.7% — degraded)\n\nThe \`notifications.send\` queue has 0 messages and is idle. The dead-letter queue has 3 messages — review these for processing failures.`,
  },
];

export const RABBITMQ_CONVERSATION_TITLES = [
  "Message Backlog Investigation",
  "Cluster Health Check",
  "Consumer Performance",
  "Dead Letter Analysis",
  "Queue Flow Optimization",
];
