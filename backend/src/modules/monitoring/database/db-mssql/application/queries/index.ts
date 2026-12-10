export class GetMssqlInstanceQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
  ) {}
}

export class ListMssqlInstancesQuery {
  constructor(
    public readonly organizationId: string,
    public readonly page?: number,
    public readonly pageSize?: number,
    public readonly status?: string,
    public readonly edition?: string,
    public readonly search?: string,
    public readonly sortBy?: string,
    public readonly sortOrder?: "ASC" | "DESC",
  ) {}
}

export class GetMssqlInstanceMetricsQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly metricNames: string[],
    public readonly from: Date,
    public readonly to: Date,
    public readonly step: number,
    public readonly timezone?: string,
  ) {}
}

export class GetMssqlInstanceMetricsSummaryQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
  ) {}
}

export class ListMssqlQueryStatsQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly from: Date,
    public readonly to: Date,
    public readonly sort: string,
    public readonly database?: string,
    public readonly page?: number,
    public readonly pageSize?: number,
  ) {}
}

export class GetMssqlQueryDetailQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly queryHash: string,
    public readonly from: Date,
    public readonly to: Date,
  ) {}
}

export class GetMssqlWaitStatsQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly from: Date,
    public readonly to: Date,
    public readonly categories?: string[],
  ) {}
}

export class GetMssqlWaitStatsTrendQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly from: Date,
    public readonly to: Date,
    public readonly categories?: string[],
  ) {}
}

export class GetMssqlInstanceStatsQuery {
  constructor(
    public readonly organizationId: string,
  ) {}
}

export class ListMonitoringRulesQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
  ) {}
}
