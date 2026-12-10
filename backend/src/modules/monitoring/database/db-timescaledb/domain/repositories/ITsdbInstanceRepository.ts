export interface TsdbInstanceFilters {
  status?: string;
  search?: string;
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortOrder?: "ASC" | "DESC";
}

export interface ITsdbInstanceRepository {
  findById(id: string, organizationId: string): Promise<any | null>;
  findAll(
    organizationId: string,
    filters?: TsdbInstanceFilters,
  ): Promise<{ instances: any[]; total: number }>;
  save(instance: any): Promise<any>;
  update(id: string, data: Partial<any>): Promise<any>;
  softDelete(id: string, organizationId: string): Promise<void>;
  updateLastSeen(id: string): Promise<void>;
  updateStatus(id: string, status: string): Promise<void>;
}
