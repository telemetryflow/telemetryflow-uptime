import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClickHouseModule } from '../../../../shared/clickhouse/clickhouse.module';
import { QueuePubsubInstanceEntity } from './infrastructure/persistence/entities/QueuePubsubInstance.entity';

// Domain - injection tokens
import {
  QUEUE_PUBSUB_INSTANCE_REPOSITORY,
  QUEUE_PUBSUB_METRICS_REPOSITORY,
} from './domain/repositories';

// Infrastructure - repositories
import { QueuePubsubInstanceRepository } from './infrastructure/persistence/repositories/QueuePubsubInstanceRepository';
import { QueuePubsubMetricsRepository } from './infrastructure/persistence/repositories/QueuePubsubMetricsRepository';

// Presentation - controllers
import { QueuePubsubMonitoringController } from './presentation/controllers';

// Application - CQRS handlers
import { CommandHandlers, QueryHandlers } from './application/handlers';
import { QueueingMqttConnectionHealthCheckScheduler } from './application/schedulers/ConnectionHealthCheck.scheduler';

@Module({
  imports: [
    CqrsModule,
    ClickHouseModule,
    TypeOrmModule.forFeature([QueuePubsubInstanceEntity]),
  ],
  controllers: [QueuePubsubMonitoringController],
  providers: [
    // Repository bindings - interface → implementation
    {
      provide: QUEUE_PUBSUB_INSTANCE_REPOSITORY,
      useClass: QueuePubsubInstanceRepository,
    },
    {
      provide: QUEUE_PUBSUB_METRICS_REPOSITORY,
      useClass: QueuePubsubMetricsRepository,
    },

    // Also register concrete classes for direct injection
    QueuePubsubInstanceRepository,
    QueuePubsubMetricsRepository,

    // Command & Query Handlers
    ...CommandHandlers,
    ...QueryHandlers,
    // Per-minute connection health-check scheduler
    QueueingMqttConnectionHealthCheckScheduler,
  ],
  exports: [
    // Export injection tokens for use in application layer
    QUEUE_PUBSUB_INSTANCE_REPOSITORY,
    QUEUE_PUBSUB_METRICS_REPOSITORY,

    // Export concrete classes
    QueuePubsubInstanceRepository,
    QueuePubsubMetricsRepository,
  ],
})
export class QueuePubsubModule {}
