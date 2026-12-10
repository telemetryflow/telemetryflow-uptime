// Allocated ID range: DBM11401–DBM11432
//
// NOTE: The original task brief proposed DBM10411–DBM10500, but that range
// collides with existing allocations in this same `GraphDefinition` system:
//   DBM10410–DBM10432  graph-registry-db-clickhouse.ts
//   DBM10451–DBM10490  graph-registry-db-aws-rds-mysql.ts
//   DBM10501+          graph-registry-db-timescaledb.ts
// The legacy file src/components/registries/graphs/graph-registry-dbm-aws-rds-postgresql.ts
// (different type — GraphPanelDef, not GraphDefinition) also occupies DBM10416–DBM10430.
// DBM114xx is the first fully-free 100-block positioned naturally for RDS PostgreSQL
// (between DynamoDB DBM113xx and Aurora DBM115xx).
//
// Categories (8 sections × 4 charts = 32 graphs):
//  DBM11401–DBM11404  Compute & Storage (CPU, memory, storage, connections)
//  DBM11405–DBM11408  I/O & Latency (IOPS, latency, throughput, queue depth)
//  DBM11409–DBM11412  Network & Connections (network throughput, XID age)
//  DBM11413–DBM11416  Buffer Cache & Memory (cache hit, local storage, swap, burst)
//  DBM11417–DBM11420  Replication & Binlog (replica lag, WAL, binlog)
//  DBM11421–DBM11424  Query Performance (PI load, top SQL, deadlocks, locks)
//  DBM11425–DBM11428  Connection & Resource Limits (logins, errors, active, max)
//  DBM11429–DBM11432  EBS Balance & Transactions (EBS balances, commits/rollbacks)

import type { GraphDefinition } from "./types";

import { DBM_AWS_RDS_POSTGRESQL_COMPUTE_STORAGE_GRAPHS } from "./db-aws-rds-postgresql/compute-storage";
import { DBM_AWS_RDS_POSTGRESQL_IO_LATENCY_GRAPHS } from "./db-aws-rds-postgresql/io-latency";
import { DBM_AWS_RDS_POSTGRESQL_NETWORK_CONNECTIONS_GRAPHS } from "./db-aws-rds-postgresql/network-connections";
import { DBM_AWS_RDS_POSTGRESQL_BUFFER_CACHE_GRAPHS } from "./db-aws-rds-postgresql/buffer-cache";
import { DBM_AWS_RDS_POSTGRESQL_REPLICATION_BINLOG_GRAPHS } from "./db-aws-rds-postgresql/replication-binlog";
import { DBM_AWS_RDS_POSTGRESQL_QUERY_PERFORMANCE_GRAPHS } from "./db-aws-rds-postgresql/query-performance";
import { DBM_AWS_RDS_POSTGRESQL_CONNECTION_LIMITS_GRAPHS } from "./db-aws-rds-postgresql/connection-limits";
import { DBM_AWS_RDS_POSTGRESQL_EBS_TRANSACTIONS_GRAPHS } from "./db-aws-rds-postgresql/ebs-transactions";

export const DBM_AWS_RDS_POSTGRESQL_GRAPHS: GraphDefinition[] = [
  ...DBM_AWS_RDS_POSTGRESQL_COMPUTE_STORAGE_GRAPHS,
  ...DBM_AWS_RDS_POSTGRESQL_IO_LATENCY_GRAPHS,
  ...DBM_AWS_RDS_POSTGRESQL_NETWORK_CONNECTIONS_GRAPHS,
  ...DBM_AWS_RDS_POSTGRESQL_BUFFER_CACHE_GRAPHS,
  ...DBM_AWS_RDS_POSTGRESQL_REPLICATION_BINLOG_GRAPHS,
  ...DBM_AWS_RDS_POSTGRESQL_QUERY_PERFORMANCE_GRAPHS,
  ...DBM_AWS_RDS_POSTGRESQL_CONNECTION_LIMITS_GRAPHS,
  ...DBM_AWS_RDS_POSTGRESQL_EBS_TRANSACTIONS_GRAPHS,
];
