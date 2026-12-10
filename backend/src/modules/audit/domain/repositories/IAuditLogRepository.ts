import { AuditLog } from "../aggregates/AuditLog";

export interface AuditLogFilters {
  organizationId?: string;
  userId?: string;
  action?: string;
  resource?: string;
  fromTime?: Date;
  toTime?: Date;
}

export interface AuditLogPagination {
  limit: number;
  offset: number;
}

export interface IAuditLogRepository {
  findAll(
    filters: AuditLogFilters,
    pagination: AuditLogPagination,
  ): Promise<AuditLog[]>;

  findById(id: string): Promise<AuditLog | null>;

  save(log: AuditLog): Promise<void>;

  count(filters: AuditLogFilters): Promise<number>;
}
