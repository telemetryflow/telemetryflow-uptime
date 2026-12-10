import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduleModule } from '@nestjs/schedule';
import { ClickHouseModule } from '../../../../shared/clickhouse/clickhouse.module';
import { DynamoDBTableEntity } from './infrastructure/persistence/entities/DynamoDBTable.entity';
import { DynamoDBAlertRuleEntity } from './infrastructure/persistence/entities/DynamoDBAlertRule.entity';
import { DYNAMODB_TABLE_REPOSITORY } from './domain/repositories/IDynamoDBTableRepository';
import { DYNAMODB_ALERT_RULE_REPOSITORY } from './domain/repositories/IDynamoDBAlertRuleRepository';
import { DYNAMODB_METRICS_REPOSITORY } from './domain/repositories/IDynamoDBMetricsRepository';
import { DYNAMODB_METADATA_REPOSITORY } from './domain/repositories/IDynamoDBMetadataRepository';
import { DYNAMODB_CONTRIBUTOR_INSIGHTS_REPOSITORY } from './domain/repositories/IDynamoDBContributorInsightsRepository';
import { DynamoDBTableRepositoryImpl } from './infrastructure/persistence/repositories/DynamoDBTableRepository';
import { DynamoDBAlertRuleRepositoryImpl } from './infrastructure/persistence/repositories/DynamoDBAlertRuleRepository';
import { DynamoDBMetricsRepositoryImpl } from './infrastructure/persistence/repositories/DynamoDBMetricsRepository';
import { DynamoDBMetadataRepositoryImpl } from './infrastructure/persistence/repositories/DynamoDBMetadataRepository';
import { DynamoDBContributorInsightsRepositoryImpl } from './infrastructure/persistence/repositories/DynamoDBContributorInsightsRepository';
import { DynamoDBApiClient } from './infrastructure/clients/dynamodb-api.client';
import { CloudWatchDynamoDBClient } from './infrastructure/clients/cloudwatch-dynamodb.client';
import { DAXApiClient } from './infrastructure/clients/dax-api.client';
import { AutoScalingClient } from './infrastructure/clients/auto-scaling.client';
import { AwsDynamodbMonitoringController } from './presentation/controllers/AwsDynamodbMonitoring.controller';
import { SyncDynamoDBTablesHandler } from './application/handlers/SyncDynamoDBTables.handler';
import { CollectDynamoDBMetricsHandler } from './application/handlers/CollectDynamoDBMetrics.handler';
import { CollectDynamoDBMetadataHandler } from './application/handlers/CollectDynamoDBMetadata.handler';
import { EvaluateDynamoDBAlertsHandler } from './application/handlers/EvaluateDynamoDBAlerts.handler';
import { CreateDynamoDBAlertRuleHandler } from './application/handlers/CreateDynamoDBAlertRule.handler';
import { GetDynamoDBTablesHandler } from './application/handlers/GetDynamoDBTables.handler';
import { GetDynamoDBTableDetailHandler } from './application/handlers/GetDynamoDBTableDetail.handler';
import { GetDynamoDBTableMetricsHandler } from './application/handlers/GetDynamoDBTableMetrics.handler';
import { GetDynamoDBIndexMetricsHandler } from './application/handlers/GetDynamoDBIndexMetrics.handler';
import { GetDynamoDBCapacityHandler } from './application/handlers/GetDynamoDBCapacity.handler';
import { GetDynamoDBAlertsHandler } from './application/handlers/GetDynamoDBAlerts.handler';
import { DynamoDBMetricsScheduler } from './application/schedulers/DynamoDBMetrics.scheduler';
import { DynamoDBMetadataScheduler } from './application/schedulers/DynamoDBMetadata.scheduler';
import { DynamoDBAlertEvaluatorScheduler } from './application/schedulers/DynamoDBAlertEvaluator.scheduler';

const CommandHandlers = [
  SyncDynamoDBTablesHandler,
  CollectDynamoDBMetricsHandler,
  CollectDynamoDBMetadataHandler,
  EvaluateDynamoDBAlertsHandler,
  CreateDynamoDBAlertRuleHandler,
];

const QueryHandlers = [
  GetDynamoDBTablesHandler,
  GetDynamoDBTableDetailHandler,
  GetDynamoDBTableMetricsHandler,
  GetDynamoDBIndexMetricsHandler,
  GetDynamoDBCapacityHandler,
  GetDynamoDBAlertsHandler,
];

@Module({
  imports: [
    CqrsModule,
    ScheduleModule.forRoot(),
    ClickHouseModule,
    TypeOrmModule.forFeature([DynamoDBTableEntity, DynamoDBAlertRuleEntity]),
  ],
  controllers: [AwsDynamodbMonitoringController],
  providers: [
    // Repository bindings
    { provide: DYNAMODB_TABLE_REPOSITORY, useClass: DynamoDBTableRepositoryImpl },
    { provide: DYNAMODB_ALERT_RULE_REPOSITORY, useClass: DynamoDBAlertRuleRepositoryImpl },
    { provide: DYNAMODB_METRICS_REPOSITORY, useClass: DynamoDBMetricsRepositoryImpl },
    { provide: DYNAMODB_METADATA_REPOSITORY, useClass: DynamoDBMetadataRepositoryImpl },
    { provide: DYNAMODB_CONTRIBUTOR_INSIGHTS_REPOSITORY, useClass: DynamoDBContributorInsightsRepositoryImpl },
    // AWS Clients
    DynamoDBApiClient,
    CloudWatchDynamoDBClient,
    DAXApiClient,
    AutoScalingClient,
    // CQRS Handlers
    ...CommandHandlers,
    ...QueryHandlers,
    // Schedulers
    DynamoDBMetricsScheduler,
    DynamoDBMetadataScheduler,
    DynamoDBAlertEvaluatorScheduler,
  ],
  exports: [
    DynamoDBApiClient,
    CloudWatchDynamoDBClient,
    DAXApiClient,
  ],
})
export class DbAwsDynamodbModule {}
