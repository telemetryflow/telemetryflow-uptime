export const DB_MONITORING_COCKROACHDB_MOCK_DATA: { question: string; answer: string }[] = [
    {
      question: "How are ranges distributed?",
      answer: "Range distribution: 12,400 ranges across 5 nodes. Per-node: node-1 2,480 ranges, node-2 2,510, node-3 2,470, node-4 2,475, node-5 2,465 (well balanced, variance <1.2%). Leaseholder distribution: node-1 holds 28% of leases (slightly skewed). Replica count: 37,200 (3x replication). Under-replicated ranges: 0.",
    },
    {
      question: "Show me replica unavailability metrics",
      answer: "Replica unavailability: 0 ranges unavailable. Under-replicated ranges: 0. Unavailable ranges: 0. Raft leader transfers: 14 in the last hour (normal rebalancing). The cluster maintains 3 replicas for every range with no degraded ranges. Quorum loss risk: none (all ranges have majority quorum available).",
    },
    {
      question: "What are the SQL latency percentiles?",
      answer: "SQL latency: p50=1.2ms, p90=4.8ms, p99=12.3ms, p99.9=45ms. By query type: SELECT p50=0.8ms, INSERT p50=3.2ms, UPDATE p50=4.1ms, DELETE p50=2.8ms. The p99.9 spike correlates with range lease transfers. No contention on any range. Transaction restart count: 8 in the last hour (0.01% of 80K transactions).",
    },
  ];
