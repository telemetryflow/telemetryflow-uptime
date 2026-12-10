export class QueryDigest {
  digest: string;
  digestText: string;
  schemaName: string;
  calls: number;
  totalTimeUs: number;
  avgTimeUs: number;
  maxTimeUs: number;
  rowsSent: number;
  rowsExamined: number;
  rowsAffected: number;
  tmpDiskTables: number;
  noIndexUsed: boolean;
  firstSeen: Date;
  lastSeen: Date;
}
