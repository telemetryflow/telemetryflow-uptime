export const DB_MONITORING_PERCONA_MOCK_DATA: { question: string; answer: string }[] = [
    {
      question: "How is the thread pool performing?",
      answer: "Percona thread pool: 72% utilization with 18/25 threads active. thread_pool_high_prio_mode=tickets, thread_pool_stall_limit=500ms. No stalls detected. Average connection wait time: 0.2ms. The pool handles 3,200 QPS with p99 latency of 12ms.",
    },
    {
      question: "Show me XtraDB engine status",
      answer: "XtraDB engine: Buffer pool 99.1% hit ratio, 16GB allocated. Adaptive hash index enabled, 1.2GB used (54% of buffer pool). Insert buffer: 23K merges, 98% hit rate. Log sequence: 89% checkpoint age. No dirty pages backlog. I/O capacity: 1,000 reads/s, 450 writes/s.",
    },
    {
      question: "What are the top expensive queries?",
      answer: "Top queries by total IO cost: (1) SELECT with FULL TABLE SCAN on `analytics_events` — 2.4M rows scanned, 3.2s avg, called 320 times, (2) complex JOIN across 4 tables — 1.8M rows, 2.1s avg, called 1.2K times, (3) subquery with filesort — 890K rows, 1.5s avg, called 5.4K times. Use Percona Toolkit pt-query-digest for deeper analysis.",
    },
  ];
