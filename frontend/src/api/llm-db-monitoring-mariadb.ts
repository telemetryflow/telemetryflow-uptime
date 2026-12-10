export const DB_MONITORING_MARIADB_MOCK_DATA: { question: string; answer: string }[] = [
    {
      question: "What is the InnoDB buffer pool hit ratio?",
      answer: "InnoDB buffer pool hit ratio is 98.7%. Buffer pool size: 12GB with 9.1GB used (75.8% utilization). Free buffer pages: 192K. Read IOPS: 2,100, Write IOPS: 890. The working set fits well within the allocated memory.",
    },
    {
      question: "Show me thread pool utilization",
      answer: "Thread pool utilization: 68% (17 of 25 threads active). thread_pool_size=25, thread_pool_max_threads=100. No threads are queued. Average query wait time: 0.3ms. Peak thread usage in the last hour: 22. The pool is adequately sized for the current workload.",
    },
    {
      question: "What are the top slow queries?",
      answer: "Top 3 slow queries: (1) SELECT FROM orders with multiple JOINs — avg 1.8s, called 4,200 times, (2) UPDATE on inventory with subquery — avg 1.2s, called 850 times, (3) SELECT COUNT(*) on audit_log — avg 0.9s, called 12K times. Index recommendations: add composite index on orders(customer_id, status).",
    },
  ];
