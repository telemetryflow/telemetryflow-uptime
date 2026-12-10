// Allocated ID range: DBM10451–DBM10490
//
// Categories:
//  DBM10451–DBM10458  CPU, Memory, Network, Storage (basic RDS CloudWatch)
//  DBM10459–DBM10462  Disk I/O, Replica Lag, PI Load, Swap
//  DBM10463–DBM10470  InnoDB detail (buffer pool, row ops, reads/writes, doublewrite)
//  DBM10471–DBM10476  Replication detail (binlog, replica lag breakdown, binlog space)
//  DBM10477–DBM10482  Query metrics (queries, slow queries, throughput, handlers)
//  DBM10483–DBM10486  Connection detail (errors, burst balance, login failures)
//  DBM10487–DBM10490  Disk I/O detail, EBS, transaction detail

import type { GraphDefinition } from "./types";

import { DBM_AWS_RDS_MYSQL_COMPUTE_STORAGE_GRAPHS } from "./db-aws-rds-mysql/compute-storage";
import { DBM_AWS_RDS_MYSQL_DISK_IO_GRAPHS } from "./db-aws-rds-mysql/disk-io";
import { DBM_AWS_RDS_MYSQL_INNODB_DETAIL_GRAPHS } from "./db-aws-rds-mysql/innodb-detail";
import { DBM_AWS_RDS_MYSQL_REPLICATION_DETAIL_GRAPHS } from "./db-aws-rds-mysql/replication-detail";
import { DBM_AWS_RDS_MYSQL_QUERY_METRICS_GRAPHS } from "./db-aws-rds-mysql/query-metrics";
import { DBM_AWS_RDS_MYSQL_CONNECTION_DETAIL_GRAPHS } from "./db-aws-rds-mysql/connection-detail";
import { DBM_AWS_RDS_MYSQL_DISK_EBS_TXN_GRAPHS } from "./db-aws-rds-mysql/disk-ebs-transaction";

export const DBM_AWS_RDS_MYSQL_GRAPHS: GraphDefinition[] = [
  ...DBM_AWS_RDS_MYSQL_COMPUTE_STORAGE_GRAPHS,
  ...DBM_AWS_RDS_MYSQL_DISK_IO_GRAPHS,
  ...DBM_AWS_RDS_MYSQL_INNODB_DETAIL_GRAPHS,
  ...DBM_AWS_RDS_MYSQL_REPLICATION_DETAIL_GRAPHS,
  ...DBM_AWS_RDS_MYSQL_QUERY_METRICS_GRAPHS,
  ...DBM_AWS_RDS_MYSQL_CONNECTION_DETAIL_GRAPHS,
  ...DBM_AWS_RDS_MYSQL_DISK_EBS_TXN_GRAPHS,
];
