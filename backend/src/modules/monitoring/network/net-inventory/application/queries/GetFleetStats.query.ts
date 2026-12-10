export class GetFleetStatsQuery {
  constructor(public readonly organizationId: string) {}
}

export class GetFleetStatsByTypeQuery {
  constructor(public readonly organizationId: string) {}
}

export class GetFleetStatsBySiteQuery {
  constructor(public readonly organizationId: string) {}
}
