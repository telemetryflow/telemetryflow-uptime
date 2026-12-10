export const DB_MONITORING_AURORA_MOCK_DATA: { question: string; answer: string }[] = [
    {
      question: "What is the topology of my Aurora cluster?",
      answer: "Your primary Aurora MySQL cluster 'tf-prod-aurora-mysql' has 3 instances: 1 writer (db.r6g.2xlarge in us-east-1a) and 2 readers (db.r6g.2xlarge in us-east-1b, db.r6g.xlarge in us-east-1c). All instances are healthy with status 'available'. The cluster endpoint routes writes to the writer, and the reader endpoint load-balances across readers.",
    },
    {
      question: "Show me Performance Insights for the writer instance",
      answer: "The writer instance tf-prod-aurora-mysql-node-1 has a total DB load of 12.8 AAS. Top SQL by load: a SELECT on users table (3.42 AAS, CPU wait), an UPDATE on orders (2.15 AAS, Lock wait), and a COUNT on sessions (1.88 AAS, IO wait). Aurora Storage IO accounts for 34.4% of total wait time. Consider adding an index on the orders.status column to reduce lock contention.",
    },
    {
      question: "How is the Serverless v2 ACU scaling?",
      answer: "Serverless v2 instances are operating normally. tf-prod-aurora-pg-node-1: 4.5 ACU (28.1% of 16 max), tf-prod-aurora-pg-reader-1: 2.8 ACU (17.5% of 16 max). The writer scaled up from 4.0 to 4.5 ACU 20 minutes ago. Estimated ACU-hours consumed: 38.7 this billing period. No scaling bottlenecks detected.",
    },
    {
      question: "What is the global database replication lag?",
      answer: "Global database 'tf-global-aurora' replication is healthy. Primary region: us-east-1. Secondary clusters: eu-west-1 (45ms lag, available), ap-southeast-3 (82ms lag, available). RPO lag: 3 seconds. Both secondaries are well within the 100ms warning threshold. The last planned failover was on 2025-11-01.",
    },
    {
      question: "Show me recent cluster events",
      answer: "8 recent events across all clusters: (1) Reader node-3 promoted to tier 2 (5 min ago, info), (2) Writer scaled to db.r6g.2xlarge (30 min ago, info), (3) ACU scaled 3.5→4.5 on pg-node-1 (1h ago, info), (4) Automatic failover initiated on mysql cluster (2h ago, warning), (5) Global replication lag exceeded threshold (4h ago, warning).",
    },
  ];
