export type QANEngine =
  | "mysql"
  | "mariadb"
  | "percona"
  | "postgresql"
  | "clickhouse"
  | "mongodb"
  | "mssql"
  | "cockroachdb"
  | "timescaledb"
  | "rds_postgresql"
  | "aurora";

export interface QANQuery {
  queryId: string;
  fingerprint: string;
  queryText?: string;
  schema: string;
  engine: QANEngine;
  calls: number;
  totalDurationMs: number;
  avgDurationMs: number;
  maxDurationMs: number;
  p50DurationMs?: number;
  p95DurationMs?: number;
  p99DurationMs?: number;
  rowsExamined: number;
  rowsSent: number;
  rowsAffected: number;
  tmpTables: number;
  tmpDiskTables: number;
  noIndexUsed: boolean;
  cacheHitRatio?: number;
  queryKind?: string;
  firstSeen: string;
  lastSeen: string;
  loadSparkline?: number[];
  loadPercentage?: number;
  queryRatio?: number;
  referencedTables?: string[];
  ioStats?: {
    sharedBlksHit: number;
    sharedBlksRead: number;
    sharedBlksDirtied: number;
    tempBlksRead: number;
    blkReadTimeMs: number;
    blkWriteTimeMs: number;
  };
}

export interface QANFilterGroup {
  name: string;
  values: QANFilterValue[];
}

export interface QANFilterValue {
  value: string;
  count: number;
  percentage: number;
}

export interface QANQueryExample {
  timestamp: string;
  queryText: string;
  durationMs: number;
  rowsSent: number;
  rowsExamined: number;
  schema: string;
  user?: string;
  host?: string;
  error?: string;
}

export interface QANQueryTable {
  schema: string;
  table: string;
  accessType: string;
  rowsRead: number;
  indexUsed?: string;
}

export interface QANTimeBucket {
  range: string;
  count: number;
  percentage: number;
}
