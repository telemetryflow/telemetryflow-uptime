import { TenantContext } from "@/modules/query/domain/value-objects";

/**
 * ListReleasesQuery — spec §14.2 GET /errors/releases.
 * Reads release rows from PostgreSQL and joins per-release event aggregates
 * from ClickHouse + issue counts in the handler.
 */
export class ListReleasesQuery {
  constructor(
    public readonly tenantContext: TenantContext,
    public readonly filters: {
      projectIds?: string[];
      from?: string;
      to?: string;
      limit?: number;
      offset?: number;
    } = {},
  ) {}
}
