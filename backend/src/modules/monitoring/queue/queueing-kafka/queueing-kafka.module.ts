import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClickHouseModule } from '../../../../shared/clickhouse/clickhouse.module';
import { QueueKafkaInstanceEntity } from './infrastructure/persistence/entities/QueueKafkaInstance.entity';

// Domain - injection tokens
import {
  QUEUE_KAFKA_INSTANCE_REPOSITORY,
  QUEUE_KAFKA_METRICS_REPOSITORY,
} from './domain/repositories';

// Infrastructure - repositories
import { QueueKafkaInstanceRepository } from './infrastructure/persistence/repositories/QueueKafkaInstanceRepository';
import { QueueKafkaMetricsRepository } from './infrastructure/persistence/repositories/QueueKafkaMetricsRepository';

// Presentation - controllers
import { QueueKafkaMonitoringController } from './presentation/controllers';

// Application - CQRS handlers
import { CommandHandlers, QueryHandlers } from './application/handlers';
import { QueueingKafkaConnectionHealthCheckScheduler } from './application/schedulers/ConnectionHealthCheck.scheduler';

@Module({
  imports: [
    CqrsModule,
    ClickHouseModule,
    TypeOrmModule.forFeature([QueueKafkaInstanceEntity]),
  ],
  controllers: [QueueKafkaMonitoringController],
  providers: [
    // Repository bindings - interface → implementation
    {
      provide: QUEUE_KAFKA_INSTANCE_REPOSITORY,
      useClass: QueueKafkaInstanceRepository,
    },
    {
      provide: QUEUE_KAFKA_METRICS_REPOSITORY,
      useClass: QueueKafkaMetricsRepository,
    },

    // Also register concrete classes for direct injection
    QueueKafkaInstanceRepository,
    QueueKafkaMetricsRepository,

    // Command & Query Handlers
    ...CommandHandlers,
    ...QueryHandlers,
    // Per-minute connection health-check scheduler
    QueueingKafkaConnectionHealthCheckScheduler,
  ],
  exports: [
    // Export injection tokens for use in application layer
    QUEUE_KAFKA_INSTANCE_REPOSITORY,
    QUEUE_KAFKA_METRICS_REPOSITORY,

    // Export concrete classes
    QueueKafkaInstanceRepository,
    QueueKafkaMetricsRepository,
  ],
})
export class QueueKafkaModule {}
