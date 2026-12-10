export class GetFleetStatsQuery {
  constructor(public readonly orgId: string) {}
}

export class GetFleetStatsByTypeQuery {
  constructor(public readonly orgId: string) {}
}

export class GetFleetStatsByProviderQuery {
  constructor(public readonly orgId: string) {}
}

export class GetFleetStatsByStatusQuery {
  constructor(public readonly orgId: string) {}
}
