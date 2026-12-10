import { TenantContext } from "@/modules/query/domain/value-objects";

/**
 * ListArtifactsQuery — spec §14.2 GET /errors/releases/{version}/artifacts.
 * Returns artifact metadata (no body) for a release.
 */
export class ListArtifactsQuery {
  constructor(
    public readonly tenantContext: TenantContext,
    public readonly version: string,
  ) {}
}
