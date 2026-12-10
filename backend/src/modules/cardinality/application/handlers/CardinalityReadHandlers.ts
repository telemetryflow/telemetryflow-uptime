/**
 * Cardinality — read-side query handlers (Wave 3).
 *
 * Thin CQRS handlers delegating to the read repository. Read path only — no
 * domain mutation. Tier changes (write path) arrive in later waves behind
 * `cardinality:manage`.
 */
import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject } from "@nestjs/common";
import {
  CARDINALITY_READ_REPOSITORY,
  type ICardinalityReadRepository,
} from "../../domain/repositories/ICardinalityReadRepository";
import {
  CARDINALITY_CHANGE_REPOSITORY,
  type ICardinalityChangeRepository,
} from "../../domain/repositories/ICardinalityChangeRepository";
import {
  GetCardinalityOverviewQuery,
  ListCardinalityProfilesQuery,
  ListFilterUsageQuery,
  ListCardinalityRecommendationsQuery,
  ListCardinalityChangesQuery,
  GetCardinalityColumnDetailQuery,
} from "../queries/CardinalityQueries";

@QueryHandler(GetCardinalityOverviewQuery)
export class GetCardinalityOverviewHandler
  implements IQueryHandler<GetCardinalityOverviewQuery>
{
  constructor(
    @Inject(CARDINALITY_READ_REPOSITORY)
    private readonly repo: ICardinalityReadRepository,
  ) {}

  async execute(query: GetCardinalityOverviewQuery) {
    return this.repo.getOverview(query.organizationId, query.from, query.to);
  }
}

@QueryHandler(ListCardinalityProfilesQuery)
export class ListCardinalityProfilesHandler
  implements IQueryHandler<ListCardinalityProfilesQuery>
{
  constructor(
    @Inject(CARDINALITY_READ_REPOSITORY)
    private readonly repo: ICardinalityReadRepository,
  ) {}

  async execute(query: ListCardinalityProfilesQuery) {
    return this.repo.listProfiles({
      organizationId: query.organizationId,
      from: query.from,
      to: query.to,
      limit: query.limit,
      offset: query.offset,
      search: query.search,
      capability: query.capability,
      signal: query.signal,
      tier: query.tier,
      table: query.table,
    });
  }
}

@QueryHandler(ListFilterUsageQuery)
export class ListFilterUsageHandler
  implements IQueryHandler<ListFilterUsageQuery>
{
  constructor(
    @Inject(CARDINALITY_READ_REPOSITORY)
    private readonly repo: ICardinalityReadRepository,
  ) {}

  async execute(query: ListFilterUsageQuery) {
    return this.repo.listUsage({
      organizationId: query.organizationId,
      from: query.from,
      to: query.to,
      limit: query.limit,
      offset: query.offset,
      search: query.search,
      capability: query.capability,
      signal: query.signal,
      table: query.table,
    });
  }
}

@QueryHandler(ListCardinalityRecommendationsQuery)
export class ListCardinalityRecommendationsHandler
  implements IQueryHandler<ListCardinalityRecommendationsQuery>
{
  constructor(
    @Inject(CARDINALITY_READ_REPOSITORY)
    private readonly repo: ICardinalityReadRepository,
  ) {}

  async execute(query: ListCardinalityRecommendationsQuery) {
    return this.repo.listRecommendations(
      query.organizationId,
      query.from,
      query.to,
      query.capability,
    );
  }
}

@QueryHandler(GetCardinalityColumnDetailQuery)
export class GetCardinalityColumnDetailHandler
  implements IQueryHandler<GetCardinalityColumnDetailQuery>
{
  constructor(
    @Inject(CARDINALITY_READ_REPOSITORY)
    private readonly repo: ICardinalityReadRepository,
  ) {}

  async execute(query: GetCardinalityColumnDetailQuery) {
    return this.repo.getColumnDetail(
      query.organizationId,
      query.tableName,
      query.columnName,
      query.from,
      query.to,
    );
  }
}

@QueryHandler(ListCardinalityChangesQuery)
export class ListCardinalityChangesHandler
  implements IQueryHandler<ListCardinalityChangesQuery>
{
  constructor(
    @Inject(CARDINALITY_CHANGE_REPOSITORY)
    private readonly changeRepo: ICardinalityChangeRepository,
  ) {}

  async execute(query: ListCardinalityChangesQuery) {
    return this.changeRepo.listChanges(
      query.organizationId,
      query.status,
      query.limit,
      query.offset,
    );
  }
}

export const CardinalityReadQueryHandlers = [
  GetCardinalityOverviewHandler,
  ListCardinalityProfilesHandler,
  ListFilterUsageHandler,
  ListCardinalityRecommendationsHandler,
  ListCardinalityChangesHandler,
  GetCardinalityColumnDetailHandler,
];
