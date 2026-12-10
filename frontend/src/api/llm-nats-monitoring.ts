/**
 * LLM Mock Data — NATS Monitoring (Core, JetStream)
 */

export const NATS_CORE_MOCK_DATA = [
  {
    question: "Are there any slow consumers in NATS?",
    answer: `Detected 3 slow consumers across the NATS cluster:\n\n1. Connection CID:4823 (analytics-worker-7) — 2.1MB pending bytes, subscription \`metrics.>\` — The client buffer is filling up faster than it can process. Connection has 1,200 active subscriptions.\n2. Connection CID:3401 (report-generator-2) — 1.5MB pending bytes, subscription \`reports.requests\` — Processing latency spike, likely GC pause.\n3. Connection CID:5892 (log-aggregator-3) — 890KB pending bytes, subscription \`logs.>\` — New connection still initializing.\n\nImpact: Messages may be dropped for these subscriptions if buffer fills completely. Recommend: (1) Scale analytics workers from 7 to 10, (2) Check JVM GC logs for report-generator, (3) Monitor log-aggregator startup completion.`,
  },
  {
    question: "Show me NATS server statistics",
    answer: `NATS Cluster: 3 servers (nats-1, nats-2, nats-3), all running v2.10.16.\n\nServer stats (cluster total):\n- Connections: 1,450 active\n- Subscriptions: 8,200\n- Messages in: 45,000/sec\n- Messages out: 52,000/sec (fan-out > 1)\n- Bytes in: 85MB/sec\n- Bytes out: 120MB/sec\n- Routes: 2 per server (full mesh)\n- Leafnodes: 5 (bridges to edge clusters)\n- Memory: 450MB/server\n- Slow consumers: 3 (see previous analysis)\n- Uptime: 45 days\n\nCluster is operating within normal parameters. No route failures or network partitions.`,
  },
  {
    question: "What subjects have the highest fan-out?",
    answer: `Top 5 subjects by subscriber count:\n\n1. \`metrics.>\` (wildcard) — 1,200 subscriptions (highest fan-out)\n2. \`alerts.critical\` — 850 subscriptions\n3. \`events.>\` (wildcard) — 620 subscriptions\n4. \`logs.>\` (wildcard) — 450 subscriptions\n5. \`health.check\` — 380 subscriptions\n\nThe \`metrics.>\` subject has 1,200 subscriptions which means every metrics message is delivered to 1,200 clients. At 12,000 msgs/sec input, this generates 14.4M msgs/sec output — the primary driver of the 52,000/sec total. Consider: (1) Use queue groups for load-balanced delivery instead of fan-out, (2) Filter at source using subject hierarchy (e.g., \`metrics.cpu.\` vs \`metrics.>\`).`,
  },
];

export const NATS_CORE_CONVERSATION_TITLES = ["Slow Consumer Investigation", "Server Statistics", "Subscription Analytics", "Route Health"];

export const NATS_JETSTREAM_MOCK_DATA = [
  {
    question: "Are there any stalled JetStream consumers?",
    answer: `Detected 2 stalled consumers:\n\n1. Consumer \`order-processor\` on stream \`ORDERS\` — 450 messages waiting (num_waiting=450), 0 acks in last 5 minutes. Delivered: 45,200, Ack floor: 44,750. Lag: 450 messages. This consumer appears completely stuck.\n\n2. Consumer \`analytics-aggregator\` on stream \`METRICS\` — 1,200 messages waiting, ack rate dropped from 500/sec to 2/sec. Partial stall.\n\nRoot cause analysis:\n- \`order-processor\`: Application pod crashed (OOMKill at 14:22 UTC), no active consumer instance.\n- \`analytics-aggregator\`: GC pause lasting 8 seconds caused temporary stall.\n\nRecommend: (1) Restart order-processor pod with higher memory limit (512Mi→1Gi), (2) Monitor analytics-aggregator for recurring GC issues, (3) Consider setting \`max_deliver\` to auto-nack stuck messages after 3 attempts.`,
  },
  {
    question: "Show me JetStream stream health",
    answer: `Stream health summary (4 streams total):\n\n1. \`METRICS\` — 2.4B messages, 18GB, file storage, 3 replicas, 12 consumers. Messages/sec: 8,500. Health: GREEN.\n2. \`ORDERS\` — 45M messages, 850MB, file storage, 3 replicas, 6 consumers. Messages/sec: 420. Health: YELLOW (1 stalled consumer).\n3. \`LOGS\` — 1.8B messages, 12GB, file storage, 3 replicas, 3 consumers. Messages/sec: 3,200. Health: GREEN.\n4. \`EVENTS\` — 120M messages, 450MB, memory storage, 1 replica, 4 consumers. Messages/sec: 1,800. Health: GREEN.\n\nTotal storage: 31.3GB (17.4% of 180GB capacity). No streams are nearing max_age or max_msgs limits. All replicated streams show healthy replication (3/3 replicas in-sync). The EVENTS stream uses memory storage for low-latency — consider file storage for durability if messages are critical.`,
  },
  {
    question: "How is JetStream ack/nack performance?",
    answer: `Ack/Nack performance across all consumers:\n\n- Total acks: 45,200/sec (99.2% of deliveries)\n- Total nacks: 380/sec (0.8% of deliveries)\n- Ack latency: P50=1.2ms, P95=4.5ms, P99=12ms\n- Redelivery rate: 0.3% (messages redelivered due to ack timeout)\n\nThe \`order-processor\` consumer has the highest nack rate (8.5%) — likely processing failures on malformed orders. The \`analytics-aggregator\` has 0% nacks (healthy). The redelivery rate of 0.3% is within normal bounds (<1%). Recommend: (1) Add validation before processing in order-processor to reduce nacks, (2) Set up DLQ for nacked messages in ORDERS stream, (3) Review ack_wait timeout (currently 5s — may be too short for slow consumers).`,
  },
];

export const NATS_JETSTREAM_CONVERSATION_TITLES = ["Stalled Consumer Investigation", "Stream Health Check", "Ack/Nack Performance", "Storage Analysis", "Consumer Lag Trends"];
