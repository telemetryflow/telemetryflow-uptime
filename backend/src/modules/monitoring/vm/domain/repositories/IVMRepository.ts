import { VirtualMachine } from '../aggregates';
import { VMId } from '../value-objects';

export interface VMFilter {
  organizationId?: string;
  workspaceId?: string;
  tenantId?: string;
  provider?: string;
  status?: string;
  osType?: string;
  name?: string;
}

export interface VMPagination {
  page: number;
  limit: number;
}

export interface VMListResult {
  vms: VirtualMachine[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface IVMRepository {
  findById(id: VMId): Promise<VirtualMachine | null>;
  findByName(name: string, organizationId: string): Promise<VirtualMachine | null>;
  findAll(filter: VMFilter, pagination: VMPagination): Promise<VMListResult>;
  save(vm: VirtualMachine): Promise<void>;
  delete(id: VMId): Promise<void>;
  softDelete(id: VMId): Promise<void>;
}

export const VM_REPOSITORY = 'IVMRepository';
