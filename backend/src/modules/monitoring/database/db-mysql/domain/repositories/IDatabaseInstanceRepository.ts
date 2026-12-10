import { DatabaseInstance } from '../aggregates/DatabaseInstance';

export interface InstanceFilters {
  status?: string;
  type?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface IDatabaseInstanceRepository {
  findById(id: string, organizationId: string): Promise<DatabaseInstance | null>;
  findAll(organizationId: string, filters?: InstanceFilters): Promise<{ instances: DatabaseInstance[]; total: number }>;
  findByOrganization(organizationId: string): Promise<DatabaseInstance[]>;
  save(instance: DatabaseInstance): Promise<DatabaseInstance>;
  softDelete(id: string, organizationId: string): Promise<void>;
  updateLastSeen(id: string): Promise<void>;
  updateStatus(id: string, status: string): Promise<void>;
}
