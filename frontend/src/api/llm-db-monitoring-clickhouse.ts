export const DB_MONITORING_CLICKHOUSE_MOCK_DATA: { question: string; answer: string }[] = [
    {
      question: "How is the merge performance across tables?",
      answer: "Merge performance is healthy. Average merge time: 2.3s. 12 active merges across 8 tables. The telemetry.metrics table has the most pending parts (340) with merges processing at 45 rows/s. No merge mutations stuck in the queue. The max_parts_for_optimize threshold is not exceeded.",
    },
    {
      question: "Show me parts count per table",
      answer: "Top 5 tables by active parts: (1) telemetry.metrics — 340 parts, 2.1TB, (2) logs.structured — 185 parts, 890GB, (3) traces.spans — 128 parts, 1.5TB, (4) metrics.rollup_1h — 92 parts, 450GB, (5) audit.events — 45 parts, 12GB. All tables are within the recommended <1000 parts per partition.",
    },
    {
      question: "Which queries have the highest latency?",
      answer: "Top 3 queries by p99 latency: (1) SELECT from metrics with GROUP BY — p99: 4.2s, scanned 850M rows, (2) SELECT from traces with arrayFilter — p99: 3.1s, scanned 120M rows, (3) SELECT from logs with regex match — p99: 2.8s, scanned 340M rows. Consider adding data-skipping indexes or materialized views for the top offenders.",
    },
  ];
