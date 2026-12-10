import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { Inject, Logger, NotFoundException } from "@nestjs/common";
import { GetReleaseQuery } from "../queries/GetRelease.query";
import {
  IErrorReleaseReadRepository,
  ERROR_RELEASE_READ_REPOSITORY,
} from "../../domain/repositories/IErrorReleaseReadRepository";
import {
  IErrorEventReadRepository,
  ERROR_EVENT_READ_REPOSITORY,
} from "../../domain/repositories/IErrorEventReadRepository";

const DEFAULT_WINDOW_MS = 90 * 24 * 60 * 60 * 1000;

/**
 * GetReleaseHandler — spec §14.2 GET /errors/releases/{version}.
 * One release's metadata + its event aggregate + issue counts.
 */
@QueryHandler(GetReleaseQuery)
export class GetReleaseHandler implements IQueryHandler<GetReleaseQuery> {
  private readonly logger = new Logger(GetReleaseHandler.name);

  constructor(
    @Inject(ERROR_RELEASE_READ_REPOSITORY)
    private readonly releases: IErrorReleaseReadRepository,
    @Inject(ERROR_EVENT_READ_REPOSITORY)
    private readonly events: IErrorEventReadRepository,
  ) {}

  async execute(query: GetReleaseQuery) {
    const tenantId = query.tenantContext.organizationId;

    const row = await this.releases.getRelease(tenantId, query.version);
    if (!row) throw new NotFoundException("Release not found");

    const to = query.to ?? new Date().toISOString();
    const from =
      query.from ?? new Date(Date.now() - DEFAULT_WINDOW_MS).toISOString();

    const [aggregates, issueCounts] = await Promise.all([
      this.events.getReleaseAggregates({
        tenantId,
        from,
        to,
        releases: [query.version],
      }),
      this.releases.getReleaseIssueCounts(tenantId),
    ]);

    const agg = aggregates.find((a) => a.release === query.version);
    const counts = issueCounts.find((c) => c.version === query.version);
    const events = agg?.events ?? 0;
    const errorEvents = agg?.error_events ?? 0;

    const data = {
      id: row.id,
      version: row.version,
      project: { service: row.service, environment: row.environment },
      commit_sha: row.commit_sha,
      deployed_at: row.deployed_at,
      first_event_at: row.first_event_at,
      events,
      users: agg?.users ?? 0,
      issues: agg?.issues ?? 0,
      new_issues: counts?.new_issues ?? 0,
      regressed: counts?.regressed ?? 0,
      error_rate: events > 0 ? errorEvents / events : 0,
      first_seen: agg?.first_seen ?? null,
      last_seen: agg?.last_seen ?? null,
    };

    this.logger.debug(`GetRelease: ${query.version} for ${tenantId}`);
    return { data, meta: { from, to } };
  }
}
