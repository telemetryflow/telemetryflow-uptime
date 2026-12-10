export interface IAwsCredentialRepository {
  findAll(orgId: string, page?: number, limit?: number): Promise<{ items: any[]; total: number }>;
  findById(id: string, orgId: string): Promise<any | null>;
  findByName(orgId: string, name: string): Promise<any | null>;
  save(credential: any): Promise<any>;
  update(id: string, orgId: string, data: Partial<any>): Promise<any>;
  softDelete(id: string, orgId: string): Promise<void>;
}

export interface IRdsMysqlInstanceRepository {
  findAll(orgId: string, filters?: { status?: string; engine?: string; region?: string }, page?: number, limit?: number): Promise<{ items: any[]; total: number }>;
  findById(id: string, orgId: string): Promise<any | null>;
  findByOrgAndIdentifier(orgId: string, credentialId: string, identifier: string): Promise<any | null>;
  findReplicas(primaryId: string, orgId: string): Promise<any[]>;
  save(instance: any): Promise<any>;
  update(id: string, orgId: string, data: Partial<any>): Promise<any>;
  softDelete(id: string, orgId: string): Promise<void>;
  findAllEnabled(): Promise<any[]>;
}

export interface IRdsMysqlMetricsRepository {
  insertBatch(rows: any[]): Promise<void>;
  query(orgId: string, instanceId: string, metricNames: string[], start: Date, end: Date, step: string, source?: string): Promise<any[]>;
}

export interface IRdsMysqlQueriesRepository {
  insertBatch(rows: any[]): Promise<void>;
  queryTop(orgId: string, instanceId: string, start: Date, end: Date, page?: number, limit?: number): Promise<{ items: any[]; total: number }>;
  querySlowQueries(orgId: string, instanceId: string, start: Date, end: Date, minLatencyMs?: number, page?: number, limit?: number): Promise<{ items: any[]; total: number }>;
}

export interface IRdsMysqlEventsRepository {
  insertBatch(rows: any[]): Promise<void>;
  query(orgId: string, instanceId: string, start: Date, end: Date, category?: string, page?: number, limit?: number): Promise<{ items: any[]; total: number }>;
}

export interface IRdsMysqlPiMetricsRepository {
  insertBatch(rows: any[]): Promise<void>;
  query(orgId: string, instanceId: string, start: Date, end: Date, dimensionGroup?: string): Promise<any[]>;
}
