/**
 * Cardinality — read-side CQRS queries (Wave 3).
 *
 * `organizationId` on every query is the resolved JWT-context org — never a
 * client-supplied value.
 */

export class GetCardinalityOverviewQuery {
  constructor(
    readonly organizationId: string,
    readonly from: Date,
    readonly to: Date,
  ) {}
}

export class ListCardinalityProfilesQuery {
  constructor(
    readonly organizationId: string,
    readonly from: Date,
    readonly to: Date,
    readonly limit: number,
    readonly offset: number,
    readonly search?: string,
    readonly capability?: string,
    readonly signal?: string,
    readonly tier?: string,
    readonly table?: string,
  ) {}
}

export class ListFilterUsageQuery {
  constructor(
    readonly organizationId: string,
    readonly from: Date,
    readonly to: Date,
    readonly limit: number,
    readonly offset: number,
    readonly search?: string,
    readonly capability?: string,
    readonly signal?: string,
    readonly table?: string,
  ) {}
}

export class ListCardinalityRecommendationsQuery {
  constructor(
    readonly organizationId: string,
    readonly from: Date,
    readonly to: Date,
    readonly capability?: string,
  ) {}
}

export class ListCardinalityChangesQuery {
  constructor(
    readonly organizationId: string,
    readonly status?: string,
    readonly limit?: number,
    readonly offset?: number,
  ) {}
}

export class GetCardinalityColumnDetailQuery {
  constructor(
    readonly organizationId: string,
    readonly tableName: string,
    readonly columnName: string,
    readonly from: Date,
    readonly to: Date,
  ) {}
}
