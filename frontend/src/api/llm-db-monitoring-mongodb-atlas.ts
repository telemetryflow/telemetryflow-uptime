export const DB_MONITORING_MONGODB_ATLAS_MOCK_DATA: { question: string; answer: string }[] = [
    {
      question: "How is connection pooling performing?",
      answer: "Connection pool: 850 active connections (max 1,000). Pool utilization: 85%. Average checkout time: 0.4ms. Connection creation rate: 12/s. No connection timeouts. The Atlas connection string is using maxPoolSize=100 across 10 application servers. Consider enabling connection monitoring alerts at 90% threshold.",
    },
    {
      question: "Show me index usage statistics",
      answer: "Index usage: 94.2% of queries use an index. Top indexes: (1) `telemetry_1` on `timestamp` — 2.1M hits, (2) `user_id_1` — 1.8M hits, (3) `compound_org_user` — 1.2M hits. Unused indexes: `legacy_status_idx` (0 hits in 30 days, 45MB). Consider dropping unused indexes to reduce write overhead.",
    },
    {
      question: "What is the shard distribution?",
      answer: "Shard distribution: 4 shards. Data distribution: shard-a 24.8%, shard-b 25.1%, shard-c 24.9%, shard-d 25.2% (well balanced). Shard key: `{organizationId: hashed}`. No jumbo chunks detected. Balancer rounds: 0 in the last hour (balanced). Chunk count: 1,240 total.",
    },
  ];
