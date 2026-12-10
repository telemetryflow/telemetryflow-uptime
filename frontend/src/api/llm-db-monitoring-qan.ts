export const DB_MONITORING_QAN_MOCK_DATA: { question: string; answer: string }[] = [
    {
      question: "What are the top slow queries across all databases?",
      answer: "Top 5 slow queries across all engines: (1) PostgreSQL: SELECT FROM audit_log with date range — 452s total, 82K calls, avg 5.5ms, (2) MySQL: INSERT into metrics_raw — 320s total, 1.2M calls, avg 0.27ms, (3) ClickHouse: SELECT with GROUP BY on 850M rows — 280s total, 340 calls, avg 823ms, (4) PostgreSQL: UPDATE dashboard_cache — 180s total, 8.5K calls, avg 21ms, (5) MySQL: SELECT with JOIN on orders — 145s total, 4.2K calls, avg 34ms.",
    },
    {
      question: "Show me query load distribution by database",
      answer: "Query load distribution: PostgreSQL 42% of total load, MySQL 31%, ClickHouse 18%, MariaDB 6%, MSSQL 3%. The PostgreSQL `audit_log` table accounts for 23% of the total database query load alone. ClickHouse queries have the highest avg latency (823ms) but lowest call count (340). MySQL handles the highest query volume (1.5M calls/hour).",
    },
    {
      question: "What queries have the highest total execution time?",
      answer: "Top 3 by total execution time: (1) `SELECT * FROM audit_log WHERE created_at BETWEEN $1 AND $2` (PostgreSQL) — 452s total, 82K calls, scans 4.2M rows avg, (2) `SELECT metric_name, avg(value) FROM metrics WHERE timestamp >= ? GROUP BY metric_name` (ClickHouse) — 280s total, 340 calls, scans 850M rows avg, (3) `INSERT INTO telemetry_metrics (...) VALUES (...)` (MySQL) — 320s total, 1.2M calls, bulk insert pattern. Optimization opportunities: add time-based index on audit_log, pre-aggregate metrics in ClickHouse materialized view.",
    },
  ];
