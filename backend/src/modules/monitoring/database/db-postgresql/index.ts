export * from './db-postgresql.module';

// Domain layer
export * from "./domain";

// Infrastructure - entities (re-exported for TypeORM)
export * from "./infrastructure/persistence/entities/DatabaseInstance.entity";
export * from "./infrastructure/persistence/entities/DatabaseInstanceTag.entity";

// Infrastructure - mappers
export * from "./infrastructure/persistence/mappers";

// Infrastructure - repositories (implementations)
export * from "./infrastructure/persistence/repositories";

// Infrastructure - services
export * from "./infrastructure/services";

// Infrastructure - migrations
export * from "./infrastructure/persistence/migrations/postgres";
export * from "./infrastructure/persistence/migrations/clickhouse";

// Shared constants & types (use explicit re-exports to avoid collision with domain value objects)
export {
  PG_METRIC_PREFIX as SHARED_PG_METRIC_PREFIX,
  PG_METRICS_NAMESPACE,
  DEFAULT_COLLECTION_INTERVALS,
  DEFAULT_THRESHOLDS,
  INSTANCE_STATUS,
  DATABASE_PROVIDER,
} from './shared/constants';
export type {
  InstanceStatus as SharedInstanceStatus,
  DatabaseProvider,
} from './shared/constants';
export type {
  ConnectionConfig as ConnectionConfigType,
  CollectionConfig as CollectionConfigType,
  InstanceMetadata,
  PostgreSQLMetric,
  PostgreSQLQueryStat,
  PostgreSQLTableStat,
} from './shared/types';