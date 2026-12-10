import { DatabaseInstance } from '../aggregates/DatabaseInstance';
import { DatabaseInstanceId } from '../value-objects';

export interface InstanceFilter {
  type?: string[];
  provider?: string[];
  status?: string[];
  environment?: string;
  search?: string;
  tags?: Record<string, string>;
}

export interface InstancePagination {
  page: number;
  limit: number;
  sortBy?: string;
  sortDir?: 'ASC' | 'DESC';
}

export interface InstanceListResult {
  instances: DatabaseInstance[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface IDatabaseInstanceRepository {
  findById(id: DatabaseInstanceId): Promise<DatabaseInstance | null>;
  findAll(organizationId: string, filter: InstanceFilter, pagination: InstancePagination): Promise<InstanceListResult>;
  findByOrganization(organizationId: string): Promise<DatabaseInstance[]>;
  findByType(organizationId: string, types: string[]): Promise<DatabaseInstance[]>;
  findByHostPortDbType(organizationId: string, host: string, port: number, databaseName: string, type: string): Promise<DatabaseInstance | null>;
  save(instance: DatabaseInstance): Promise<void>;
  softDelete(id: DatabaseInstanceId): Promise<void>;
  countByType(organizationId: string): Promise<Record<string, number>>;
  countByStatus(organizationId: string): Promise<Record<string, number>>;
  countByProvider(organizationId: string): Promise<Record<string, number>>;
  findStaleInstances(threshold: Date): Promise<DatabaseInstance[]>;
  findExpiredMaintenance(): Promise<DatabaseInstance[]>;
  /**
   * All non-deleted instances not in maintenance, across ALL organizations —
   * candidates for the per-minute connection health-check scheduler.
   */
  findHealthCheckCandidates(): Promise<DatabaseInstance[]>;
}

export const DATABASE_INSTANCE_REPOSITORY = 'IDatabaseInstanceRepository';
