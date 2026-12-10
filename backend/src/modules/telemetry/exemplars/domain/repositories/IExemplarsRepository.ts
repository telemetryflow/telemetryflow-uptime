export interface Exemplar {
  timestamp: Date;
  metricName: string;
  value: number;
  traceId: string;
  spanId: string;
  labels: Record<string, string>;
  filteredLabels: Record<string, string>;
  serviceName: string;
  organizationId: string;
  workspaceId?: string;
  tenantId?: string;
}

export interface ExemplarQueryFilter {
  metricName?: string;
  traceId?: string;
  serviceName?: string;
  organizationId: string;
  workspaceId?: string;
  tenantId?: string;
  from: Date;
  to: Date;
}

export interface ExemplarQueryResult {
  exemplars: Exemplar[];
  total: number;
}

export interface IExemplarsRepository {
  ingest(exemplars: Exemplar[]): Promise<void>;
  query(filter: ExemplarQueryFilter, limit?: number): Promise<ExemplarQueryResult>;
  getForMetric(metricName: string, organizationId: string, from: Date, to: Date, limit?: number): Promise<Exemplar[]>;
  getForTrace(traceId: string, organizationId: string): Promise<Exemplar[]>;
}

export const EXEMPLARS_REPOSITORY = 'IExemplarsRepository';
