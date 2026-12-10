export class GetCredentialsQuery {
  constructor(
    public readonly organizationId: string,
    public readonly page?: number,
    public readonly limit?: number,
  ) {}
}

export class GetCredentialByIdQuery {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}

export class GetInstancesQuery {
  constructor(
    public readonly organizationId: string,
    public readonly status?: string,
    public readonly engine?: string,
    public readonly page?: number,
    public readonly limit?: number,
  ) {}
}

export class GetInstanceByIdQuery {
  constructor(
    public readonly id: string,
    public readonly organizationId: string,
  ) {}
}

export class DiscoverInstancesQuery {
  constructor(
    public readonly organizationId: string,
    public readonly credentialId: string,
    public readonly engineFilter?: string,
  ) {}
}

export class GetReplicasQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
  ) {}
}

export class GetMetricsQuery {
  constructor(
    public readonly organizationId: string,
    public readonly instanceId: string,
    public readonly metricNames: string[],
    public readonly start: Date,
    public readonly end: Date,
    public readonly step: string,
    public readonly source?: string,
  ) {}
}

export class GetQueriesQuery {
  constructor(
    public readonly organizationId: string,
    public readonly instanceId: string,
    public readonly start: Date,
    public readonly end: Date,
    public readonly page?: number,
    public readonly limit?: number,
  ) {}
}

export class GetSlowQueriesQuery {
  constructor(
    public readonly organizationId: string,
    public readonly instanceId: string,
    public readonly start: Date,
    public readonly end: Date,
    public readonly minLatencyMs?: number,
    public readonly page?: number,
    public readonly limit?: number,
  ) {}
}

export class GetEventsQuery {
  constructor(
    public readonly organizationId: string,
    public readonly instanceId: string,
    public readonly start: Date,
    public readonly end: Date,
    public readonly category?: string,
    public readonly page?: number,
    public readonly limit?: number,
  ) {}
}

export class GetPerformanceInsightsQuery {
  constructor(
    public readonly organizationId: string,
    public readonly instanceId: string,
    public readonly start: Date,
    public readonly end: Date,
    public readonly dimensionGroup?: string,
  ) {}
}

export class GetOverviewQuery {
  constructor(
    public readonly organizationId: string,
  ) {}
}
