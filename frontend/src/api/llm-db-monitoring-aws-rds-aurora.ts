export const DB_MONITORING_AWS_RDS_AURORA_MOCK_DATA: { question: string; answer: string }[] = [
    {
      question: "What is the cluster topology?",
      answer: "Aurora cluster: 1 writer + 2 readers. Writer: db.r6g.2xlarge (us-east-1a). Readers: db.r6g.large (us-east-1b, us-east-1c). Cluster endpoint: prod-aurora.cluster-cxxx.us-east-1.rds.amazonaws.com. Storage: 2.1TB, auto-scaling enabled. Max connections: 1,000 per instance. Total connections: 412.",
    },
    {
      question: "How is Serverless ACU scaling?",
      answer: "Serverless v2 ACU: Min 8, Max 32, Current 14.5. Scaling events in the last hour: 3 scale-ups (avg 2.5 ACU increase), 1 scale-down. Average scaling cooldown: 4 minutes. Current throughput: 2,800 connections, 4,500 QPS. The cluster is well within the ACU capacity headroom.",
    },
    {
      question: "Show me recent failover events",
      answer: "No failover events in the last 7 days. Last failover: 12 days ago (planned maintenance). Aurora's 6-way storage replication is healthy across 3 AZs. RTO: <30 seconds, RPO: near-zero. The cluster endpoint properly routes traffic to the writer instance.",
    },
  ];
