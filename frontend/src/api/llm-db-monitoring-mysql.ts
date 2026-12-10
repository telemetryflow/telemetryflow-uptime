export const DB_MONITORING_MYSQL_MOCK_DATA: { question: string; answer: string }[] = [
    {
      question: "What is the InnoDB buffer pool hit ratio?",
      answer: "InnoDB buffer pool hit ratio is 99.2%, which is excellent (target >95%). The buffer pool size is 8GB with 6.2GB used. Freeable memory: 8.1GB. No buffer pool pressure detected. Current read IOPS: 1,250 and write IOPS: 680. The high hit ratio indicates the working set fits comfortably in memory.",
    },
    {
      question: "Show me slow queries for the last hour",
      answer: "3 slow queries detected in the last hour: (1) SELECT on notifications with BETWEEN — avg latency 1536ms, 288K shared blocks read, (2) SELECT on orders JOIN order_items — avg latency 1030ms, 640K shared blocks read, (3) VACUUM ANALYZE on notifications — avg latency 1700ms. All three are IO-bound. Consider adding composite indexes on the notification and order tables.",
    },
    {
      question: "How is replication lag on my read replicas?",
      answer: "Replication lag on tf-prod-aurora-mysql-node-2 is 5.2ms (avg), which is healthy. Node-3 shows 4.8ms lag. Both replicas are streaming and within acceptable thresholds (<100ms warning, <1000ms critical). No replication delays or errors detected in the last 24 hours.",
    },
    {
      question: "What are the top queries by execution time?",
      answer: "Top 5 queries by total execution time: (1) INSERT into audit_log — 253s total, 120.5K executions, (2) SELECT users — 542s total, 45.2K executions, (3) SELECT reviews JOIN — 288s total, 15.2K executions, (4) UPDATE orders — 199s total, 28.4K executions, (5) SELECT products JOIN — 144s total, 8.5K executions. The audit_log INSERT has the highest exec count at 120.5K.",
    },
    {
      question: "Show me connection pool utilization",
      answer: "Active connections: 145 (avg) with variance of ±40. Current max_connections is 1000, putting utilization at 14.5%. Peak connections in the last hour: 185. Connection count is stable with no signs of connection leakage. The commit latency is 1.8ms and DML latency is 3.2ms, both within normal ranges.",
    },
  ];
