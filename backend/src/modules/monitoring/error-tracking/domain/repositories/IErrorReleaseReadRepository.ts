export const ERROR_RELEASE_READ_REPOSITORY = "ERROR_RELEASE_READ_REPOSITORY";

/** A release row joined to its project (spec §14.2 Releases page). */
export interface ReleaseRow {
  id: string;
  project_id: string;
  service: string;
  environment: string;
  version: string;
  commit_sha: string | null;
  deployed_at: string | null;
  first_event_at: string | null;
}

/** Per-release issue counts derived from PostgreSQL error_issues. */
export interface ReleaseIssueCounts {
  version: string;
  new_issues: number;
  regressed: number;
}

export interface ListReleasesQueryParams {
  tenantId: string;
  projectIds?: string[];
  limit: number;
  offset: number;
}

/**
 * PostgreSQL read repository for releases + their issue counts (spec §14.2).
 * Tenant-scoped via error_projects.tenant_id. Event-volume aggregates per
 * release are read separately from ClickHouse (IErrorEventReadRepository).
 */
export interface IErrorReleaseReadRepository {
  listReleases(params: ListReleasesQueryParams): Promise<ReleaseRow[]>;
  getRelease(tenantId: string, version: string): Promise<ReleaseRow | null>;
  /**
   * new_issues = issues whose first_release = version; regressed = those also
   * currently in the 'regressed' state. Grouped by first_release for a tenant.
   */
  getReleaseIssueCounts(tenantId: string): Promise<ReleaseIssueCounts[]>;
}
