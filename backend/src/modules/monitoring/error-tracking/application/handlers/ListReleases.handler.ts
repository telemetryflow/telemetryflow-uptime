import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { Inject, Logger } from "@nestjs/common";
import { ListReleasesQuery } from "../queries/ListReleases.query";
import {
  IErrorReleaseReadRepository,
  ERROR_RELEASE_READ_REPOSITORY,
} from "../../domain/repositories/IErrorReleaseReadRepository";
import {
  IErrorEventReadRepository,
  ERROR_EVENT_READ_REPOSITORY,
  ReleaseAggregate,
} from "../../domain/repositories/IErrorEventReadRepository";

const DEFAULT_LIMIT = 50;
const DEFAULT_WINDOW_MS = 90 * 24 * 60 * 60 * 1000; // 90 days of releases

/**
 * ListReleasesHandler — spec §14.2 GET /errors/releases.
 * Release rows (PostgreSQL) joined with per-release event aggregates
 * (ClickHouse) and issue counts (PostgreSQL error_issues.first_release).
 */
@QueryHandler(ListReleasesQuery)
export class ListReleasesHandler implements IQueryHandler<ListReleasesQuery> {
  private readonly logger = new Logger(ListReleasesHandler.name);

  constructor(
    @Inject(ERROR_RELEASE_READ_REPOSITORY)
    private readonly releases: IErrorReleaseReadRepository,
    @Inject(ERROR_EVENT_READ_REPOSITORY)
    private readonly events: IErrorEventReadRepository,
  ) {}

  async execute(query: ListReleasesQuery) {
    const tenantId = query.tenantContext.organizationId;
    const limit = query.filters.limit ?? DEFAULT_LIMIT;
    const offset = query.filters.offset ?? 0;
    const to = query.filters.to ?? new Date().toISOString();
    const from =
      query.filters.from ??
      new Date(Date.now() - DEFAULT_WINDOW_MS).toISOString();

    const rows = await this.releases.listReleases({
      tenantId,
      projectIds: query.filters.projectIds,
      limit,
      offset,
    });

    const [aggregates, issueCounts] = await Promise.all([
      this.events.getReleaseAggregates({ tenantId, from, to }),
      this.releases.getReleaseIssueCounts(tenantId),
    ]);

    const aggByRelease = new Map<string, ReleaseAggregate>(
      aggregates.map((a) => [a.release, a]),
    );
    const countsByRelease = new Map(issueCounts.map((c) => [c.version, c]));

    const data = rows.map((r) => {
      const agg = aggByRelease.get(r.version);
      const counts = countsByRelease.get(r.version);
      const events = agg?.events ?? 0;
      const errorEvents = agg?.error_events ?? 0;
      return {
        id: r.id,
        version: r.version,
        project: { service: r.service, environment: r.environment },
        commit_sha: r.commit_sha,
        deployed_at: r.deployed_at,
        first_event_at: r.first_event_at,
        events,
        users: agg?.users ?? 0,
        issues: agg?.issues ?? 0,
        new_issues: counts?.new_issues ?? 0,
        regressed: counts?.regressed ?? 0,
        error_rate: events > 0 ? errorEvents / events : 0,
        last_seen: agg?.last_seen ?? null,
      };
    });

    this.logger.debug(`ListReleases: ${data.length} release(s) for ${tenantId}`);
    return { data, meta: { limit, offset, from, to } };
  }
}
