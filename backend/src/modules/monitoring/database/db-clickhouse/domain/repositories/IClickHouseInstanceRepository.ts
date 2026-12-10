export interface ClickHouseInstanceFilters {
  status?: string;
  clusterName?: string;
  search?: string;
  page?: number;
  pageSize?: number;
  sortBy?: string;
  sortOrder?: "ASC" | "DESC";
}

export interface ClickHouseInstanceData {
  id?: string;
  instanceId: string;
  httpPort: number;
  nativePort: number;
  clusterName?: string;
  organizationId: string;
  name?: string;
  status?: string;
  lastSeenAt?: Date;
  metadata?: Record<string, unknown>;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface ClickHouseInstancePage {
  instances: ClickHouseInstanceData[];
  total: number;
}

export interface IClickHouseInstanceRepository {
  findById(id: string, organizationId: string): Promise<ClickHouseInstanceData | null>;
  findAll(
    organizationId: string,
    filters?: ClickHouseInstanceFilters,
  ): Promise<ClickHouseInstancePage>;
  save(instance: Partial<ClickHouseInstanceData>): Promise<ClickHouseInstanceData>;
  update(id: string, data: Partial<ClickHouseInstanceData>): Promise<ClickHouseInstanceData>;
  softDelete(id: string, organizationId: string): Promise<void>;
  updateLastSeen(id: string): Promise<void>;
  updateStatus(id: string, status: string): Promise<void>;
}
