/**
 * MongoDB Community Domain Repository Interfaces
 */

export interface MongoInstanceFilters {
  status?: string;
  replicaSet?: string;
  memberState?: string;
  search?: string;
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortOrder?: "ASC" | "DESC";
}

export interface IMongoInstanceRepository {
  findById(id: string, organizationId: string): Promise<any | null>;
  findAll(
    organizationId: string,
    filters?: MongoInstanceFilters,
  ): Promise<{ instances: any[]; total: number }>;
  save(instance: any): Promise<any>;
  update(id: string, data: Partial<any>): Promise<any>;
  delete(id: string, organizationId: string): Promise<void>;
  updateLastSeen(id: string): Promise<void>;
  updateStatus(id: string, status: string): Promise<void>;
}

export interface MongoMetricsQueryParams {
  instanceId: string;
  organizationId: string;
  metricNames?: string[];
  from: Date;
  to: Date;
  table: string;
}

export interface IMongoMetricsRepository {
  queryMetrics(params: MongoMetricsQueryParams): Promise<any[]>;
  querySlowQueries(params: {
    instanceId: string;
    organizationId: string;
    from: Date;
    to: Date;
    threshold?: number;
    limit?: number;
  }): Promise<any[]>;
  queryFingerprints(params: {
    instanceId: string;
    organizationId: string;
    from: Date;
    to: Date;
    limit?: number;
  }): Promise<any[]>;
  queryCollections(params: {
    instanceId: string;
    organizationId: string;
    database?: string;
  }): Promise<any[]>;
  queryIndexStats(params: {
    instanceId: string;
    organizationId: string;
    database: string;
    collection: string;
  }): Promise<any[]>;
}

export interface IMongoReplicaSetRepository {
  findById(id: string, organizationId: string): Promise<any | null>;
  findAll(organizationId: string): Promise<any[]>;
  findByName(name: string, organizationId: string): Promise<any | null>;
  save(replicaSet: any): Promise<any>;
  update(id: string, data: Partial<any>): Promise<any>;
}

export const MONGO_INSTANCE_REPOSITORY = "MongoInstanceRepository";
export const MONGO_METRICS_REPOSITORY = "MongoMetricsRepository";
export const MONGO_REPLICA_SET_REPOSITORY = "MongoReplicaSetRepository";
