import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ScheduleModule } from "@nestjs/schedule";
import { EventEmitterModule } from "@nestjs/event-emitter";
import { ApiKeysModule } from "@/modules/api-keys/api-keys.module";

// Controllers
import { AwsRdsPostgresqlMonitoringController } from "./presentation/controllers/AwsRdsPostgresqlMonitoring.controller";
import { AwsRdsPostgresqlAgentController } from "./presentation/controllers/AwsRdsPostgresqlAgent.controller";

// Infrastructure - TypeORM entities
import { AwsCredentialTypeOrmEntity } from "./infrastructure/persistence/typeorm/aws-credential.typeorm-entity";
import { RdsPostgresqlInstanceTypeOrmEntity } from "./infrastructure/persistence/typeorm/rds-postgresql-instance.typeorm-entity";

// Infrastructure - TypeORM repositories
import { AwsCredentialTypeOrmRepository } from "./infrastructure/persistence/typeorm/aws-credential.typeorm-repository";
import { RdsPostgresqlInstanceTypeOrmRepository } from "./infrastructure/persistence/typeorm/rds-postgresql-instance.typeorm-repository";

// Infrastructure - ClickHouse repositories
import { RdsPostgresqlMetricsClickHouseRepository } from "./infrastructure/persistence/clickhouse/rds-postgresql-metrics.clickhouse-repository";
import { RdsPostgresqlQueriesClickHouseRepository } from "./infrastructure/persistence/clickhouse/rds-postgresql-queries.clickhouse-repository";
import { RdsPostgresqlEventsClickHouseRepository } from "./infrastructure/persistence/clickhouse/rds-postgresql-events.clickhouse-repository";
import { RdsPostgresqlPiMetricsClickHouseRepository } from "./infrastructure/persistence/clickhouse/rds-postgresql-pi-metrics.clickhouse-repository";

// Infrastructure - AWS services
import { AwsClientFactory } from "./infrastructure/aws/aws-client.factory";
import { StsService } from "./infrastructure/aws/sts.service";
import { CloudWatchMetricsService } from "./infrastructure/aws/cloudwatch-metrics.service";
import { RdsApiService } from "./infrastructure/aws/rds-api.service";
import { EnhancedMonitoringService } from "./infrastructure/aws/enhanced-monitoring.service";
import { PerformanceInsightsService } from "./infrastructure/aws/performance-insights.service";
import { RateLimiterService } from "./infrastructure/aws/rate-limiter.service";
import { CredentialEncryptionService } from "./infrastructure/encryption/credential-encryption.service";

// Domain repository tokens
import {
  AWS_CREDENTIAL_REPOSITORY,
  RDS_POSTGRESQL_INSTANCE_REPOSITORY,
  RDS_POSTGRESQL_METRICS_REPOSITORY,
  RDS_POSTGRESQL_QUERIES_REPOSITORY,
  RDS_POSTGRESQL_EVENTS_REPOSITORY,
  RDS_POSTGRESQL_PI_METRICS_REPOSITORY,
} from "./domain/repositories/index";

// Command handlers
import { CreateCredentialHandler } from "./application/commands/handlers/create-credential.handler";
import { UpdateCredentialHandler } from "./application/commands/handlers/update-credential.handler";
import { DeleteCredentialHandler } from "./application/commands/handlers/delete-credential.handler";
import { ValidateCredentialHandler } from "./application/commands/handlers/validate-credential.handler";
import { RegisterInstanceHandler } from "./application/commands/handlers/register-instance.handler";
import { UpdateInstanceHandler } from "./application/commands/handlers/update-instance.handler";
import { DeleteInstanceHandler } from "./application/commands/handlers/delete-instance.handler";
import { RefreshInstanceMetadataHandler } from "./application/commands/handlers/refresh-instance-metadata.handler";
import { IngestCloudwatchMetricsHandler } from "./application/commands/handlers/ingest-cloudwatch-metrics.handler";
import { IngestEnhancedMonitoringHandler } from "./application/commands/handlers/ingest-enhanced-monitoring.handler";
import { IngestPerformanceInsightsHandler } from "./application/commands/handlers/ingest-performance-insights.handler";
import { IngestRdsEventsHandler } from "./application/commands/handlers/ingest-rds-events.handler";
import { IngestPgLogHandler } from "./application/commands/handlers/ingest-pg-log.handler";
import { IngestAgentMetricsHandler } from "./application/commands/handlers/ingest-agent-metrics.handler";
import { AiAnalysisHandler } from "./application/commands/handlers/ai-analysis.handler";

// Alert evaluator
import { RdsPostgresqlAlertEvaluator } from "./infrastructure/metrics/rds-postgresql-alert-evaluator";

// Query handlers
import { GetCredentialsHandler } from "./application/queries/handlers/get-credentials.handler";
import { GetCredentialByIdHandler } from "./application/queries/handlers/get-credential-by-id.handler";
import { GetInstancesHandler } from "./application/queries/handlers/get-instances.handler";
import { GetInstanceByIdHandler } from "./application/queries/handlers/get-instance-by-id.handler";
import { DiscoverInstancesHandler } from "./application/queries/handlers/discover-instances.handler";
import { GetReplicasHandler } from "./application/queries/handlers/get-replicas.handler";
import { GetMetricsHandler } from "./application/queries/handlers/get-metrics.handler";
import { GetQueriesHandler } from "./application/queries/handlers/get-queries.handler";
import { GetSlowQueriesHandler } from "./application/queries/handlers/get-slow-queries.handler";
import { GetEventsHandler } from "./application/queries/handlers/get-events.handler";
import { GetPerformanceInsightsHandler } from "./application/queries/handlers/get-performance-insights.handler";
import { GetOverviewHandler } from "./application/queries/handlers/get-overview.handler";

// Schedulers
import { CloudwatchPollerScheduler } from "./application/schedulers/cloudwatch-poller.scheduler";
import { EnhancedMonitoringPollerScheduler } from "./application/schedulers/enhanced-monitoring-poller.scheduler";
import { PerformanceInsightsPollerScheduler } from "./application/schedulers/performance-insights-poller.scheduler";
import { RdsApiPollerScheduler } from "./application/schedulers/rds-api-poller.scheduler";
import { PgLogPollerScheduler } from "./application/schedulers/pg-log-poller.scheduler";

const commandHandlers = [
  CreateCredentialHandler,
  UpdateCredentialHandler,
  DeleteCredentialHandler,
  ValidateCredentialHandler,
  RegisterInstanceHandler,
  UpdateInstanceHandler,
  DeleteInstanceHandler,
  RefreshInstanceMetadataHandler,
  IngestCloudwatchMetricsHandler,
  IngestEnhancedMonitoringHandler,
  IngestPerformanceInsightsHandler,
  IngestRdsEventsHandler,
  IngestPgLogHandler,
  IngestAgentMetricsHandler,
  AiAnalysisHandler,
];

const queryHandlers = [
  GetCredentialsHandler,
  GetCredentialByIdHandler,
  GetInstancesHandler,
  GetInstanceByIdHandler,
  DiscoverInstancesHandler,
  GetReplicasHandler,
  GetMetricsHandler,
  GetQueriesHandler,
  GetSlowQueriesHandler,
  GetEventsHandler,
  GetPerformanceInsightsHandler,
  GetOverviewHandler,
];

const schedulers = [
  CloudwatchPollerScheduler,
  EnhancedMonitoringPollerScheduler,
  PerformanceInsightsPollerScheduler,
  RdsApiPollerScheduler,
  PgLogPollerScheduler,
];

@Module({
  imports: [
    CqrsModule,
    ApiKeysModule,
    ScheduleModule.forRoot(),
    EventEmitterModule.forRoot(),
    TypeOrmModule.forFeature([AwsCredentialTypeOrmEntity, RdsPostgresqlInstanceTypeOrmEntity]),
  ],
  controllers: [AwsRdsPostgresqlMonitoringController, AwsRdsPostgresqlAgentController],
  providers: [
    // AWS infrastructure
    CredentialEncryptionService,
    AwsClientFactory,
    StsService,
    RateLimiterService,
    CloudWatchMetricsService,
    RdsApiService,
    EnhancedMonitoringService,
    PerformanceInsightsService,
    // TypeORM repositories
    AwsCredentialTypeOrmRepository,
    RdsPostgresqlInstanceTypeOrmRepository,
    // ClickHouse repositories
    RdsPostgresqlMetricsClickHouseRepository,
    RdsPostgresqlQueriesClickHouseRepository,
    RdsPostgresqlEventsClickHouseRepository,
    RdsPostgresqlPiMetricsClickHouseRepository,
    // Repository tokens → implementations
    { provide: AWS_CREDENTIAL_REPOSITORY, useExisting: AwsCredentialTypeOrmRepository },
    { provide: RDS_POSTGRESQL_INSTANCE_REPOSITORY, useExisting: RdsPostgresqlInstanceTypeOrmRepository },
    { provide: RDS_POSTGRESQL_METRICS_REPOSITORY, useExisting: RdsPostgresqlMetricsClickHouseRepository },
    { provide: RDS_POSTGRESQL_QUERIES_REPOSITORY, useExisting: RdsPostgresqlQueriesClickHouseRepository },
    { provide: RDS_POSTGRESQL_EVENTS_REPOSITORY, useExisting: RdsPostgresqlEventsClickHouseRepository },
    { provide: RDS_POSTGRESQL_PI_METRICS_REPOSITORY, useExisting: RdsPostgresqlPiMetricsClickHouseRepository },
    // CQRS handlers
    ...commandHandlers,
    ...queryHandlers,
    // Schedulers
    ...schedulers,
    // Alert evaluation
    RdsPostgresqlAlertEvaluator,
  ],
  exports: [],
})
export class DbAwsRdsPostgresqlModule {}
