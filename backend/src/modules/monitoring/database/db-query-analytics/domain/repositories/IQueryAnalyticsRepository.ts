import {
  QANQuery,
  QANQueryExample,
  QANQueryTable,
  QANTimeBucket,
  QANFilterGroup,
} from "../../shared/types";

export interface QANListParams {
  organizationId: string;
  instanceId?: string;
  agentId?: string;
  engine?: string;
  engines?: string[];
  schema?: string;
  schemas?: string[];
  queryKinds?: string[];
  user?: string;
  host?: string;
  queryKind?: string;
  minDurationMs?: number;
  search?: string;
  sort?: string;
  order?: "ASC" | "DESC";
  page?: number;
  pageSize?: number;
  from?: string;
  to?: string;
}

export interface QANListResult {
  queries: QANQuery[];
  pagination: {
    total: number;
    page: number;
    pageSize: number;
  };
  totalLoadMs?: number;
  totalCalls?: number;
}

export interface IQANRepository {
  listQueries(params: QANListParams): Promise<QANListResult>;
  getQueryDetail(
    organizationId: string,
    instanceId: string,
    engine: string,
    queryId: string,
    from: string,
    to: string,
  ): Promise<QANQuery | null>;
  getQueryExamples(
    organizationId: string,
    instanceId: string,
    engine: string,
    queryId: string,
    from: string,
    to: string,
    limit: number,
  ): Promise<QANQueryExample[]>;
  getQueryTables(
    organizationId: string,
    instanceId: string,
    engine: string,
    queryId: string,
  ): Promise<QANQueryTable[]>;
  getTimeDistribution(
    organizationId: string,
    instanceId: string,
    engine: string,
    queryId: string,
    from: string,
    to: string,
  ): Promise<QANTimeBucket[]>;
  getLoadSparkline(
    organizationId: string,
    instanceId: string,
    engine: string,
    queryId: string,
    from: string,
    to: string,
    buckets?: number,
  ): Promise<number[]>;
  getFilterOptions(
    organizationId: string,
    engine?: string,
    instanceId?: string,
    from?: string,
    to?: string,
  ): Promise<QANFilterGroup[]>;

  /**
   * Unified QAN read from the qan_metrics table (fed by TFO-Agent v1.2+).
   * When agentId is provided, queries the unified qan_metrics table instead
   * of per-engine tables.
   */
  listQueriesUnified(params: QANListParams): Promise<QANListResult>;

  /**
   * Filter options from the unified qan_metrics table.
   */
  getFilterOptionsUnified(
    organizationId: string,
    agentId?: string,
    from?: string,
    to?: string,
  ): Promise<QANFilterGroup[]>;
}
