/** Minimal query option types for the Uptime / Status Page read side. */

export interface PaginationOptions {
  page?: number;
  limit?: number;
  offset?: number;
}

export interface InfrastructureQueryOptions {
  includeDeleted?: boolean;
  includeMetrics?: boolean;
  expandRelations?: boolean;
}
