export const DB_MONITORING_MSSQL_MOCK_DATA: { question: string; answer: string }[] = [
    {
      question: "What is the buffer cache hit ratio?",
      answer: "Buffer cache hit ratio: 98.4%. Buffer pool: 32GB allocated, 28.1GB used (87.8%). Page life expectancy: 4,200 seconds (target >300). Total page reads: 8.2M, cache hits: 8.07M. Checkpoint pages/sec: 340. No memory pressure detected.",
    },
    {
      question: "Show me wait statistics",
      answer: "Top 5 wait types: (1) PAGEIOLATCH_SH — 28% of total wait time (storage I/O bottleneck on tempdb), (2) LCK_M_U — 18% (update lock contention on `Orders` table), (3) SOS_SCHEDULER_YIELD — 12% (CPU pressure, consider increasing MAXDOP), (4) ASYNC_NETWORK_IO — 9% (client application not consuming results fast enough), (5) WRITELOG — 7% (transaction log I/O).",
    },
    {
      question: "Are there any deadlocks?",
      answer: "2 deadlocks detected in the last 24 hours. Both involved concurrent UPDATE on the `Inventory` table from different SPIDs. Deadlock graph shows key-lookup escalation. Recommendation: add a covering index on `Inventory(product_id, warehouse_id)` to eliminate the key lookup that causes the deadlock chain.",
    },
  ];
