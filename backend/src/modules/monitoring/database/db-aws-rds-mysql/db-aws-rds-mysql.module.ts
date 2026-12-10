import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ScheduleModule } from "@nestjs/schedule";
import { ApiKeysModule } from "@/modules/api-keys/api-keys.module";
import { AwsCredentialEntity } from "./infrastructure/persistence/entities/AwsCredential.entity";
import { RdsMysqlInstanceEntity } from "./infrastructure/persistence/entities/RdsMysqlInstance.entity";
import { TypeormAwsCredentialRepository } from "./infrastructure/persistence/repositories/typeorm-aws-credential.repository";
import { TypeormRdsMysqlInstanceRepository } from "./infrastructure/persistence/repositories/typeorm-rds-mysql-instance.repository";
import { RdsMysqlClickHouseService } from "./infrastructure/services/RdsMysqlClickHouse.service";
import { CredentialEncryptionService } from "./infrastructure/encryption/credential-encryption.service";
import { AwsClientFactory } from "./infrastructure/aws/aws-client.factory";
import { StsService } from "./infrastructure/aws/sts.service";
import { RateLimiterService } from "./infrastructure/aws/rate-limiter.service";
import { CloudWatchMetricsService } from "./infrastructure/aws/cloudwatch-metrics.service";
import { EnhancedMonitoringService } from "./infrastructure/aws/enhanced-monitoring.service";
import { PerformanceInsightsService } from "./infrastructure/aws/performance-insights.service";
import { RdsApiService } from "./infrastructure/aws/rds-api.service";
import { AwsRdsMysqlMonitoringController } from "./presentation/controllers/AwsRdsMysqlMonitoring.controller";
import { AwsRdsMysqlAgentController } from "./presentation/controllers/AwsRdsMysqlAgent.controller";
import {
  CreateCredentialHandler, UpdateCredentialHandler, DeleteCredentialHandler, ValidateCredentialHandler,
  RegisterInstanceHandler, UpdateInstanceHandler, DeleteInstanceHandler, RefreshInstanceMetadataHandler,
  IngestCloudwatchMetricsHandler, IngestEnhancedMonitoringHandler, IngestPerformanceInsightsHandler,
  IngestRdsEventsHandler, IngestSlowQueryLogHandler, IngestAgentMetricsHandler,
  GetCredentialsHandler, GetCredentialByIdHandler, GetInstancesHandler, GetInstanceByIdHandler,
  DiscoverInstancesHandler, GetReplicasHandler, GetMetricsHandler, GetQueriesHandler,
  GetSlowQueriesHandler, GetEventsHandler, GetPerformanceInsightsHandler, GetOverviewHandler,
} from "./application/handlers";
import { RdsMysqlPollerScheduler } from "./application/schedulers/rds-mysql-poller.scheduler";

const CommandHandlers = [
  CreateCredentialHandler, UpdateCredentialHandler, DeleteCredentialHandler, ValidateCredentialHandler,
  RegisterInstanceHandler, UpdateInstanceHandler, DeleteInstanceHandler, RefreshInstanceMetadataHandler,
  IngestCloudwatchMetricsHandler, IngestEnhancedMonitoringHandler, IngestPerformanceInsightsHandler,
  IngestRdsEventsHandler, IngestSlowQueryLogHandler, IngestAgentMetricsHandler,
];

const QueryHandlers = [
  GetCredentialsHandler, GetCredentialByIdHandler, GetInstancesHandler, GetInstanceByIdHandler,
  DiscoverInstancesHandler, GetReplicasHandler, GetMetricsHandler, GetQueriesHandler,
  GetSlowQueriesHandler, GetEventsHandler, GetPerformanceInsightsHandler, GetOverviewHandler,
];

@Module({
  imports: [
    CqrsModule,
    ApiKeysModule,
    ScheduleModule.forRoot(),
    TypeOrmModule.forFeature([AwsCredentialEntity, RdsMysqlInstanceEntity]),
  ],
  controllers: [AwsRdsMysqlMonitoringController, AwsRdsMysqlAgentController],
  providers: [
    ...CommandHandlers,
    ...QueryHandlers,
    TypeormAwsCredentialRepository,
    TypeormRdsMysqlInstanceRepository,
    RdsMysqlClickHouseService,
    CredentialEncryptionService,
    AwsClientFactory,
    StsService,
    RateLimiterService,
    CloudWatchMetricsService,
    EnhancedMonitoringService,
    PerformanceInsightsService,
    RdsApiService,
    RdsMysqlPollerScheduler,
  ],
  exports: [
    TypeormAwsCredentialRepository,
    TypeormRdsMysqlInstanceRepository,
    RdsMysqlClickHouseService,
  ],
})
export class DbAwsRdsMysqlModule {}
