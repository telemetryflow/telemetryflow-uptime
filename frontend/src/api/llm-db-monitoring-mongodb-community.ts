export const DB_MONITORING_MONGODB_COMMUNITY_MOCK_DATA: { question: string; answer: string }[] = [
    {
      question: "What is the working set size?",
      answer: "Working set: 4.8GB (60% of 8GB WiredTiger cache). Page faults/sec: 145 (target <1,000). Resident memory: 6.2GB. The working set fits comfortably in cache with a 40% safety margin. No evidence of cache thrashing. Consider monitoring for working set growth if document count increases.",
    },
    {
      question: "Show me page fault rates",
      answer: "Page fault trends: Average 145/s over the last hour (peak 320/s during the 14:00 batch job). Faults are primarily on the `telemetry.metrics` collection (72% of total). No excessive major page faults detected. Storage IOPS: 2,100 read / 680 write. The SSD-backed storage handles the load without saturation.",
    },
    {
      question: "How is replication lag across replica set?",
      answer: "Replica set: 3 nodes (1 primary, 2 secondaries). Replication lag: node-2 at 1.2s, node-3 at 0.8s. Both secondaries are in STEADY state. Optime lag: node-2 2,450 ops behind, node-3 1,200 ops behind. No replication halts or rollbacks. Oplog window: 28 hours. Heartbeat latency: <5ms on all nodes.",
    },
  ];
