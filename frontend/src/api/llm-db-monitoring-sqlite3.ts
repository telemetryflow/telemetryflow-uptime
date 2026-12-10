export const DB_MONITORING_SQLITE3_MOCK_DATA: { question: string; answer: string }[] = [
    {
      question: "What is the page cache efficiency?",
      answer: "Page cache efficiency: 96.3% hit rate. Cache size: 2,000 pages (default). Total page reads: 1.2M, cache hits: 1.16M, cache misses: 44K. Consider increasing cache_size pragma for the read-heavy workload. WAL mode is active with 18MB WAL file.",
    },
    {
      question: "Show me WAL checkpoint statistics",
      answer: "WAL checkpoint stats: Last checkpoint 2 minutes ago (PASSIVE mode). WAL file size: 18MB (below the 50MB threshold). checkpoint_busy_count=0, checkpoint_failure_count=0. Average checkpoint duration: 45ms. No checkpoint starvation detected. Consider switching to WAL2 for higher throughput.",
    },
    {
      question: "Are there lock contention issues?",
      answer: "Lock contention: Low. SQLITE_BUSY events: 12 in the last hour (0.01% of 85K operations). Average lock wait time: 0.8ms. No deadlocks detected. Busy timeout is set to 5,000ms. The database handles 240 read transactions/s and 8 write transactions/s without contention.",
    },
  ];
