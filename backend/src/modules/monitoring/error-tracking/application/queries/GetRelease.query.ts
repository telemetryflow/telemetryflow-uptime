import { TenantContext } from "@/modules/query/domain/value-objects";

/**
 * GetReleaseQuery — spec §14.2 GET /errors/releases/{version}.
 * One release's metadata + event aggregates + issue counts.
 */
export class GetReleaseQuery {
  constructor(
    public readonly tenantContext: TenantContext,
    public readonly version: string,
    public readonly from?: string,
    public readonly to?: string,
  ) {}
}
