// Query classes for MongoDB Community Monitoring

export class QueryMongoInstancesQuery {
  constructor(
    public readonly organizationId: string,
    public readonly page?: number,
    public readonly limit?: number,
    public readonly status?: string,
    public readonly replicaSet?: string,
    public readonly memberState?: string,
    public readonly search?: string,
    public readonly sortBy?: string,
    public readonly sortOrder?: "ASC" | "DESC",
  ) {}
}

export class QueryMongoInstanceByIdQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
  ) {}
}

export class QueryMongoMetricsQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly metricNames: string[],
    public readonly from: Date,
    public readonly to: Date,
    public readonly step: number = 60,
  ) {}
}

export class QueryMongoInstanceStatusQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
  ) {}
}

export class QueryMongoReplicaSetsQuery {
  constructor(public readonly organizationId: string) {}
}

export class QueryMongoReplicaSetStatusQuery {
  constructor(
    public readonly replicaSetId: string,
    public readonly organizationId: string,
  ) {}
}

export class QueryMongoOplogQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
  ) {}
}

export class QueryMongoShardingOverviewQuery {
  constructor(public readonly organizationId: string) {}
}

export class QueryMongoShardingChunksQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
  ) {}
}

export class QueryMongoSlowQueriesQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly from: Date,
    public readonly to: Date,
    public readonly threshold?: number,
    public readonly limit?: number,
  ) {}
}

export class QueryMongoFingerprintsQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly from: Date,
    public readonly to: Date,
    public readonly limit?: number,
  ) {}
}

export class QueryMongoCollectionsQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly database?: string,
  ) {}
}

export class QueryMongoCollectionIndexesQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
    public readonly database: string,
    public readonly collection: string,
  ) {}
}

export class QueryMongoWiredTigerQuery {
  constructor(
    public readonly instanceId: string,
    public readonly organizationId: string,
  ) {}
}

export class QueryMongoSummaryQuery {
  constructor(public readonly organizationId: string) {}
}
