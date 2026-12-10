import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import {
  QueryMongoInstancesQuery,
  QueryMongoInstanceByIdQuery,
  QueryMongoMetricsQuery,
  QueryMongoInstanceStatusQuery,
  QueryMongoReplicaSetsQuery,
  QueryMongoReplicaSetStatusQuery,
  QueryMongoOplogQuery,
  QueryMongoShardingOverviewQuery,
  QueryMongoShardingChunksQuery,
  QueryMongoSlowQueriesQuery,
  QueryMongoFingerprintsQuery,
  QueryMongoCollectionsQuery,
  QueryMongoCollectionIndexesQuery,
  QueryMongoWiredTigerQuery,
  QueryMongoSummaryQuery,
} from "./index";
import { MongoInstanceEntity } from "../../domain/entities/mongo-instance.entity";
import { MongoReplicaSetEntity } from "../../domain/entities/mongo-replica-set.entity";
import { TypeormMongoInstanceRepository } from "../../infrastructure/persistence/repositories/MongoInstanceRepository";
import { TypeormMongoReplicaSetRepository } from "../../infrastructure/persistence/repositories/MongoReplicaSetRepository";
import { MongoMetricsRepository } from "../../infrastructure/persistence/repositories/MongoMetricsRepository";
import { MetricsCache, getModuleCache } from "../../../shared/MetricsCache";

// ---------------------------------------------------------------------------
// QueryMongoInstancesHandler
// ---------------------------------------------------------------------------

@QueryHandler(QueryMongoInstancesQuery)
@Injectable()
export class QueryMongoInstancesHandler implements IQueryHandler<QueryMongoInstancesQuery> {
  constructor(private readonly instanceRepo: TypeormMongoInstanceRepository) {}

  async execute(query: QueryMongoInstancesQuery) {
    const {
      organizationId,
      page,
      limit,
      status,
      replicaSet,
      memberState,
      search,
      sortBy,
      sortOrder,
    } = query;
    const result = await this.instanceRepo.findAll(organizationId, {
      status,
      replicaSet,
      memberState,
      search,
      page: page || 1,
      pageSize: limit || 20,
      sortBy: sortBy || "createdAt",
      sortOrder: sortOrder || "DESC",
    });

    return {
      data: result.instances,
      total: result.total,
      page: page || 1,
      limit: limit || 20,
      totalPages: Math.ceil(result.total / (limit || 20)),
    };
  }
}

// ---------------------------------------------------------------------------
// QueryMongoInstanceByIdHandler
// ---------------------------------------------------------------------------

@QueryHandler(QueryMongoInstanceByIdQuery)
@Injectable()
export class QueryMongoInstanceByIdHandler implements IQueryHandler<QueryMongoInstanceByIdQuery> {
  constructor(private readonly instanceRepo: TypeormMongoInstanceRepository) {}

  async execute(query: QueryMongoInstanceByIdQuery) {
    const { instanceId, organizationId } = query;
    return this.instanceRepo.findById(instanceId, organizationId);
  }
}

// ---------------------------------------------------------------------------
// QueryMongoMetricsHandler
// ---------------------------------------------------------------------------

export interface TimeSeriesResponse {
  instanceId: string;
  from: string;
  to: string;
  step: number;
  table: string;
  series: any[];
}

@QueryHandler(QueryMongoMetricsQuery)
@Injectable()
export class QueryMongoMetricsHandler implements IQueryHandler<QueryMongoMetricsQuery> {
  private readonly cache = getModuleCache('db-mongodb-community');

  constructor(private readonly metricsRepo: MongoMetricsRepository) {}

  async execute(query: QueryMongoMetricsQuery): Promise<TimeSeriesResponse> {
    const { instanceId, organizationId, metricNames, from, to, step } = query;

    const cacheKey = MetricsCache.buildKey({
      organizationId,
      i: instanceId, m: metricNames, f: from?.getTime(), t: to?.getTime(), s: step,
    });
    const cached = this.cache.get<TimeSeriesResponse>(cacheKey);
    if (cached) return cached;

    let table: string;
    if (step < 300) {
      table = "db_mongodb_metrics";
    } else if (step < 3600) {
      table = "db_mongodb_metrics_1m";
    } else if (step < 86400) {
      table = "db_mongodb_metrics_1h";
    } else {
      table = "db_mongodb_metrics_1d";
    }

    const series = await this.metricsRepo.queryMetrics({
      instanceId, organizationId, metricNames, from, to, table,
    });

    const result = { instanceId, from: from.toISOString(), to: to.toISOString(), step, table, series };
    this.cache.set(cacheKey, result);
    return result;
  }
}

// ---------------------------------------------------------------------------
// QueryMongoInstanceStatusHandler
// ---------------------------------------------------------------------------

@QueryHandler(QueryMongoInstanceStatusQuery)
@Injectable()
export class QueryMongoInstanceStatusHandler implements IQueryHandler<QueryMongoInstanceStatusQuery> {
  constructor(
    private readonly instanceRepo: TypeormMongoInstanceRepository,
    private readonly metricsRepo: MongoMetricsRepository,
  ) {}

  async execute(query: QueryMongoInstanceStatusQuery) {
    const { instanceId, organizationId } = query;
    const instance = await this.instanceRepo.findById(
      instanceId,
      organizationId,
    );
    if (!instance) return null;

    // Get latest status metrics from ClickHouse
    const metrics = await this.metricsRepo.queryMetrics({
      instanceId,
      organizationId,
      metricNames: [
        "db.mongodb.connections.current",
        "db.mongodb.connections.available",
        "db.mongodb.opcounters.query",
        "db.mongodb.memory.resident",
        "db.mongodb.memory.virtual",
      ],
      from: new Date(Date.now() - 600_000),
      to: new Date(),
      table: "db_mongodb_metrics",
    });

    return {
      ...instance,
      latestMetrics: metrics,
    };
  }
}

// ---------------------------------------------------------------------------
// QueryMongoReplicaSetsHandler
// ---------------------------------------------------------------------------

@QueryHandler(QueryMongoReplicaSetsQuery)
@Injectable()
export class QueryMongoReplicaSetsHandler implements IQueryHandler<QueryMongoReplicaSetsQuery> {
  constructor(
    private readonly replicaSetRepo: TypeormMongoReplicaSetRepository,
  ) {}

  async execute(query: QueryMongoReplicaSetsQuery) {
    return this.replicaSetRepo.findAll(query.organizationId);
  }
}

// ---------------------------------------------------------------------------
// QueryMongoReplicaSetStatusHandler
// ---------------------------------------------------------------------------

@QueryHandler(QueryMongoReplicaSetStatusQuery)
@Injectable()
export class QueryMongoReplicaSetStatusHandler implements IQueryHandler<QueryMongoReplicaSetStatusQuery> {
  constructor(
    private readonly replicaSetRepo: TypeormMongoReplicaSetRepository,
    private readonly instanceRepo: TypeormMongoInstanceRepository,
  ) {}

  async execute(query: QueryMongoReplicaSetStatusQuery) {
    const { replicaSetId, organizationId } = query;
    const rs = await this.replicaSetRepo.findById(replicaSetId, organizationId);
    if (!rs) return null;

    // Get all members of this replica set
    const { instances } = await this.instanceRepo.findAll(organizationId, {
      replicaSet: rs.name,
      pageSize: 50,
    });

    return {
      ...rs,
      members: instances,
    };
  }
}

// ---------------------------------------------------------------------------
// QueryMongoOplogHandler
// ---------------------------------------------------------------------------

@QueryHandler(QueryMongoOplogQuery)
@Injectable()
export class QueryMongoOplogHandler implements IQueryHandler<QueryMongoOplogQuery> {
  constructor(private readonly metricsRepo: MongoMetricsRepository) {}

  async execute(query: QueryMongoOplogQuery) {
    const { instanceId, organizationId } = query;
    const metrics = await this.metricsRepo.queryMetrics({
      instanceId,
      organizationId,
      metricNames: [
        "db.mongodb.oplog.size",
        "db.mongodb.oplog.window_secs",
        "db.mongodb.oplog.applied_ops",
      ],
      from: new Date(Date.now() - 3600_000),
      to: new Date(),
      table: "db_mongodb_metrics",
    });
    return { instanceId, metrics };
  }
}

// ---------------------------------------------------------------------------
// QueryMongoShardingOverviewHandler
// ---------------------------------------------------------------------------

@QueryHandler(QueryMongoShardingOverviewQuery)
@Injectable()
export class QueryMongoShardingOverviewHandler implements IQueryHandler<QueryMongoShardingOverviewQuery> {
  constructor(
    @InjectRepository(MongoInstanceEntity)
    private readonly instanceRepo: Repository<MongoInstanceEntity>,
  ) {}

  async execute(query: QueryMongoShardingOverviewQuery) {
    const mongosInstances = await this.instanceRepo.find({
      where: { organizationId: query.organizationId, isMongos: true },
    });
    return { mongosInstances, totalShards: 0, databases: [] };
  }
}

// ---------------------------------------------------------------------------
// QueryMongoShardingChunksHandler
// ---------------------------------------------------------------------------

@QueryHandler(QueryMongoShardingChunksQuery)
@Injectable()
export class QueryMongoShardingChunksHandler implements IQueryHandler<QueryMongoShardingChunksQuery> {
  constructor(private readonly metricsRepo: MongoMetricsRepository) {}

  async execute(query: QueryMongoShardingChunksQuery) {
    const { instanceId, organizationId } = query;
    const metrics = await this.metricsRepo.queryMetrics({
      instanceId,
      organizationId,
      metricNames: [
        "db.mongodb.sharding.chunks_total",
        "db.mongodb.sharding.chunks_migrating",
        "db.mongodb.sharding.jumbo_chunks",
      ],
      from: new Date(Date.now() - 3600_000),
      to: new Date(),
      table: "db_mongodb_metrics",
    });
    return { instanceId, metrics };
  }
}

// ---------------------------------------------------------------------------
// QueryMongoSlowQueriesHandler
// ---------------------------------------------------------------------------

@QueryHandler(QueryMongoSlowQueriesQuery)
@Injectable()
export class QueryMongoSlowQueriesHandler implements IQueryHandler<QueryMongoSlowQueriesQuery> {
  constructor(private readonly metricsRepo: MongoMetricsRepository) {}

  async execute(query: QueryMongoSlowQueriesQuery) {
    return this.metricsRepo.querySlowQueries({
      instanceId: query.instanceId,
      organizationId: query.organizationId,
      from: query.from,
      to: query.to,
      threshold: query.threshold,
      limit: query.limit,
    });
  }
}

// ---------------------------------------------------------------------------
// QueryMongoFingerprintsHandler
// ---------------------------------------------------------------------------

@QueryHandler(QueryMongoFingerprintsQuery)
@Injectable()
export class QueryMongoFingerprintsHandler implements IQueryHandler<QueryMongoFingerprintsQuery> {
  constructor(private readonly metricsRepo: MongoMetricsRepository) {}

  async execute(query: QueryMongoFingerprintsQuery) {
    return this.metricsRepo.queryFingerprints({
      instanceId: query.instanceId,
      organizationId: query.organizationId,
      from: query.from,
      to: query.to,
      limit: query.limit,
    });
  }
}

// ---------------------------------------------------------------------------
// QueryMongoCollectionsHandler
// ---------------------------------------------------------------------------

@QueryHandler(QueryMongoCollectionsQuery)
@Injectable()
export class QueryMongoCollectionsHandler implements IQueryHandler<QueryMongoCollectionsQuery> {
  constructor(private readonly metricsRepo: MongoMetricsRepository) {}

  async execute(query: QueryMongoCollectionsQuery) {
    return this.metricsRepo.queryCollections({
      instanceId: query.instanceId,
      organizationId: query.organizationId,
      database: query.database,
    });
  }
}

// ---------------------------------------------------------------------------
// QueryMongoCollectionIndexesHandler
// ---------------------------------------------------------------------------

@QueryHandler(QueryMongoCollectionIndexesQuery)
@Injectable()
export class QueryMongoCollectionIndexesHandler implements IQueryHandler<QueryMongoCollectionIndexesQuery> {
  constructor(private readonly metricsRepo: MongoMetricsRepository) {}

  async execute(query: QueryMongoCollectionIndexesQuery) {
    return this.metricsRepo.queryIndexStats({
      instanceId: query.instanceId,
      organizationId: query.organizationId,
      database: query.database,
      collection: query.collection,
    });
  }
}

// ---------------------------------------------------------------------------
// QueryMongoWiredTigerHandler
// ---------------------------------------------------------------------------

@QueryHandler(QueryMongoWiredTigerQuery)
@Injectable()
export class QueryMongoWiredTigerHandler implements IQueryHandler<QueryMongoWiredTigerQuery> {
  constructor(private readonly metricsRepo: MongoMetricsRepository) {}

  async execute(query: QueryMongoWiredTigerQuery) {
    const { instanceId, organizationId } = query;
    const metrics = await this.metricsRepo.queryMetrics({
      instanceId,
      organizationId,
      metricNames: [
        "db.mongodb.wiredtiger.cache_bytes",
        "db.mongodb.wiredtiger.cache_evictions",
        "db.mongodb.wiredtiger.cache_hit_ratio",
        "db.mongodb.wiredtiger.read_tickets",
        "db.mongodb.wiredtiger.write_tickets",
        "db.mongodb.wiredtiger.checkpoint_time_ms",
      ],
      from: new Date(Date.now() - 3600_000),
      to: new Date(),
      table: "db_mongodb_metrics",
    });
    return { instanceId, metrics };
  }
}

// ---------------------------------------------------------------------------
// QueryMongoSummaryHandler
// ---------------------------------------------------------------------------

@QueryHandler(QueryMongoSummaryQuery)
@Injectable()
export class QueryMongoSummaryHandler implements IQueryHandler<QueryMongoSummaryQuery> {
  constructor(
    private readonly instanceRepo: TypeormMongoInstanceRepository,
    private readonly replicaSetRepo: TypeormMongoReplicaSetRepository,
  ) {}

  async execute(query: QueryMongoSummaryQuery) {
    const { organizationId } = query;

    const statusCounts = await this.instanceRepo.countByStatus(organizationId);
    const replicaSets = await this.replicaSetRepo.findAll(organizationId);

    const { instances, total } = await this.instanceRepo.findAll(
      organizationId,
      { pageSize: 1000 },
    );

    return {
      totalInstances: total,
      healthyInstances: statusCounts["healthy"] || 0,
      warningInstances: statusCounts["warning"] || 0,
      criticalInstances: statusCounts["critical"] || 0,
      unknownInstances: statusCounts["unknown"] || 0,
      totalReplicaSets: replicaSets.length,
      healthyReplicaSets: replicaSets.filter((rs) => rs.status === "healthy")
        .length,
      instances,
    };
  }
}
