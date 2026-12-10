/* istanbul ignore file */
export interface QueryFingerprint {
  fingerprintId: string;
  queryFingerprint: string;
  appName: string;
  executionCount: number;
  rowsReadAvg: number;
  rowsWrittenAvg: number;
  latencyMeanMs: number;
  latencyP50Ms: number;
  latencyP90Ms: number;
  latencyP99Ms: number;
  maxMemUsageAvg: number;
  contentionTimeAvgMs: number;
  cpuNanosAvg: number;
  queryType: string;
}

export interface ContentotionEvent {
  tableId: string;
  indexId: string;
  numContentionEvents: number;
  cumulativeContentionTime: string;
  key: string;
  txnId: string;
  count: number;
}

export interface ICockroachdbQueriesRepository {
  queryTopStatements(
    orgId: string,
    instanceId: string,
    from: Date,
    to: Date,
    sort: string,
    limit: number,
  ): Promise<QueryFingerprint[]>;

  queryStatementDetail(
    orgId: string,
    instanceId: string,
    fingerprintId: string,
    from: Date,
    to: Date,
  ): Promise<QueryFingerprint | null>;

  queryContentionEvents(
    orgId: string,
    instanceId: string,
    from: Date,
    to: Date,
  ): Promise<ContentotionEvent[]>;
}
