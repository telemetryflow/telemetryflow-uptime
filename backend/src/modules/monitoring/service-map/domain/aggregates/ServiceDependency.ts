export enum DependencyType {
  SYNC = "sync",
  ASYNC = "async",
  DATABASE = "database",
  CACHE = "cache",
  QUEUE = "queue",
}

export enum DependencyStatus {
  ACTIVE = "active",
  INACTIVE = "inactive",
  FAILED = "failed",
}

export interface ServiceDependency {
  id: string;
  sourceServiceId: string;
  targetServiceId: string;
  type: DependencyType;
  status: DependencyStatus;
  protocol?: string;
  latencyMs?: number;
  errorRate?: number;
  requestRate?: number;
  metadata?: Record<string, unknown>;
  organizationId: string;
  createdAt: Date;
  updatedAt: Date;
}
