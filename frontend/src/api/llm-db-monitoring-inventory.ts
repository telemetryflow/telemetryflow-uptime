export const DB_MONITORING_INVENTORY_MOCK_DATA: { question: string; answer: string }[] = [
    {
      question: "How many database instances are currently offline?",
      answer: "Currently 2 out of 15 instances are offline: ClickHouse Analytics (kubernetes, port 8123) has been offline for 45 minutes — the TFO-Agent lost connection after a network policy change. Staging MySQL (docker, port 3306) has been offline for 12 minutes — container restart in progress. All other 13 instances across 8 database types are healthy. Recommend: (1) Verify network policies allow agent→ClickHouse traffic on port 8123, (2) Check Docker container restart logs for the MySQL instance.",
    },
    {
      question: "Show me the fleet composition by database type",
      answer: "Your fleet has 15 instances across 8 database types: PostgreSQL (3: 1 primary + 1 replica + 1 staging), MySQL (2), ClickHouse (1), MongoDB (1), MSSQL (1), MariaDB (1), CockroachDB (1), TimescaleDB (1), SQLite3 (1), AWS RDS PostgreSQL (1), AWS RDS MySQL (1), Aurora PostgreSQL (1). Provider distribution: self-hosted (8), aws-rds (2), aws-aurora (1), docker (1), kubernetes (1), embedded (1). 13/15 instances are healthy, 1 degraded, 1 unreachable.",
    },
    {
      question: "Which instances are in a degraded state?",
      answer: "1 instance is degraded: Staging PostgreSQL (staging.internal:5432) — error count: 3 in last 5 min, last error: 'FATAL: sorry, too many clients already (max_connections=100)'. The connection pool is exhausted. The degraded status was triggered when errorCount exceeded the 3-error threshold. Active connections: 100/100 (100% utilization). Root cause: The staging frontend was deployed with a connection leak — each API request opens a new PG connection without closing. Recommend: (1) Restart the staging frontend pods, (2) Increase max_connections to 200, (3) Add PgBouncer connection pooler.",
    },
    {
      question: "What is the distribution of database providers?",
      answer: "Provider distribution: self-hosted (8 instances, 53%), AWS RDS (2, 13%), AWS Aurora (1, 7%), Docker (1, 7%), Kubernetes (1, 7%), Embedded (1, 7%). The majority of your instances are self-hosted. Average uptime: 42 days. All AWS instances are in ap-southeast-1. Consider: (1) Set up cross-region replication for production PostgreSQL, (2) Add monitoring rules for CockroachDB and MSSQL which were recently added to the fleet.",
    },
    {
      question: "Show me the QAN coverage across the fleet",
      answer: "QAN (Query Analytics) is enabled on 8 of 15 instances: PostgreSQL (3/3 — all have pg_stat_statements), MySQL (2/2 — performance_schema enabled), ClickHouse (1/1 — system.query_log active), MongoDB (1/1 — database profiler at slow-op level). QAN is NOT available on: MSSQL (needs Query Store enabled), MariaDB (needs slow_query_log), SQLite3 (no QAN support), CockroachDB (needs stmt diagnostics), TimescaleDB (shares PG pg_stat_statements — enabled). Total queries tracked in last hour: 2.4M across all QAN-enabled instances. Top query by total time: a PostgreSQL analytics query scanning 12M rows (452s total, 82K calls).",
    },
    {
      question: "Which instances need attention based on recent metrics?",
      answer: "3 instances need attention:\n\n1. **Staging PostgreSQL** (DEGRADED) — Connection pool exhausted at 100/100. Connection leak detected.\n2. **Production MySQL** (WARNING) — Slow query rate increased from 5/min to 45/min in the last 30 minutes. A new deployment at 14:20 UTC introduced a missing index.\n3. **Production ClickHouse** (INFO) — Parts count on telemetry.metrics table reached 340 (approaching 1000 limit). Consider running OPTIMIZE TABLE FINAL during off-peak hours.\n\nAll other 12 instances are operating within normal parameters.",
    },
  ];
