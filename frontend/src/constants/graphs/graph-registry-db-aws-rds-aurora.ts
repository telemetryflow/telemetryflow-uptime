import type { GraphDefinition } from './types';

import { DBM_AWS_RDS_AURORA_CPU_MEMORY_GRAPHS } from "./db-aws-rds-aurora/cpu-memory";
import { DBM_AWS_RDS_AURORA_NETWORK_GRAPHS } from "./db-aws-rds-aurora/network";
import { DBM_AWS_RDS_AURORA_CONNECTIONS_GRAPHS } from "./db-aws-rds-aurora/connections";
import { DBM_AWS_RDS_AURORA_AURORA_STORAGE_GRAPHS } from "./db-aws-rds-aurora/aurora-storage";
import { DBM_AWS_RDS_AURORA_REPLICA_LAG_GRAPHS } from "./db-aws-rds-aurora/replica-lag";
import { DBM_AWS_RDS_AURORA_TRANSACTIONS_THROUGHPUT_GRAPHS } from "./db-aws-rds-aurora/transactions-throughput";
import { DBM_AWS_RDS_AURORA_LATENCY_GRAPHS } from "./db-aws-rds-aurora/latency";
import { DBM_AWS_RDS_AURORA_INNODB_GRAPHS } from "./db-aws-rds-aurora/innodb";
import { DBM_AWS_RDS_AURORA_BINARY_LOG_GRAPHS } from "./db-aws-rds-aurora/binary-log";
import { DBM_AWS_RDS_AURORA_DISK_IO_GRAPHS } from "./db-aws-rds-aurora/disk-io";
import { DBM_AWS_RDS_AURORA_AURORA_SERVERLESS_GRAPHS } from "./db-aws-rds-aurora/aurora-serverless";
import { DBM_AWS_RDS_AURORA_AURORA_BACKTRACK_GRAPHS } from "./db-aws-rds-aurora/aurora-backtrack";
import { DBM_AWS_RDS_AURORA_AURORA_CLONE_GRAPHS } from "./db-aws-rds-aurora/aurora-clone";
import { DBM_AWS_RDS_AURORA_AURORA_GLOBAL_DB_GRAPHS } from "./db-aws-rds-aurora/aurora-global-db";
import { DBM_AWS_RDS_AURORA_AURORA_MULTI_MASTER_GRAPHS } from "./db-aws-rds-aurora/aurora-multi-master";
import { DBM_AWS_RDS_AURORA_PERFORMANCE_INSIGHTS_GRAPHS } from "./db-aws-rds-aurora/performance-insights";

// Allocated ID range: DBM11501-DBM11560
export const DBM_AWS_RDS_AURORA_GRAPHS: GraphDefinition[] = [
  ...DBM_AWS_RDS_AURORA_CPU_MEMORY_GRAPHS,
  ...DBM_AWS_RDS_AURORA_NETWORK_GRAPHS,
  ...DBM_AWS_RDS_AURORA_CONNECTIONS_GRAPHS,
  ...DBM_AWS_RDS_AURORA_AURORA_STORAGE_GRAPHS,
  ...DBM_AWS_RDS_AURORA_REPLICA_LAG_GRAPHS,
  ...DBM_AWS_RDS_AURORA_TRANSACTIONS_THROUGHPUT_GRAPHS,
  ...DBM_AWS_RDS_AURORA_LATENCY_GRAPHS,
  ...DBM_AWS_RDS_AURORA_INNODB_GRAPHS,
  ...DBM_AWS_RDS_AURORA_BINARY_LOG_GRAPHS,
  ...DBM_AWS_RDS_AURORA_DISK_IO_GRAPHS,
  ...DBM_AWS_RDS_AURORA_AURORA_SERVERLESS_GRAPHS,
  ...DBM_AWS_RDS_AURORA_AURORA_BACKTRACK_GRAPHS,
  ...DBM_AWS_RDS_AURORA_AURORA_CLONE_GRAPHS,
  ...DBM_AWS_RDS_AURORA_AURORA_GLOBAL_DB_GRAPHS,
  ...DBM_AWS_RDS_AURORA_AURORA_MULTI_MASTER_GRAPHS,
  ...DBM_AWS_RDS_AURORA_PERFORMANCE_INSIGHTS_GRAPHS,
];
