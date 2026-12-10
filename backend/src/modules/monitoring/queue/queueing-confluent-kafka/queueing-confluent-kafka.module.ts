import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClickHouseModule } from '../../../../shared/clickhouse/clickhouse.module';
import { QueueConfluentKafkaInstanceEntity } from './infrastructure/persistence/entities/QueueConfluentKafkaInstance.entity';

// Domain - injection tokens
import {
  QUEUE_CONFLUENT_KAFKA_INSTANCE_REPOSITORY,
  QUEUE_CONFLUENT_KAFKA_METRICS_REPOSITORY,
} from './domain/repositories';

// Infrastructure - repositories
import { QueueConfluentKafkaInstanceRepository } from './infrastructure/persistence/repositories/QueueConfluentKafkaInstanceRepository';
import { QueueConfluentKafkaMetricsRepository } from './infrastructure/persistence/repositories/QueueConfluentKafkaMetricsRepository';

// Presentation - controllers
import { QueueConfluentKafkaMonitoringController } from './presentation/controllers';

// Application - CQRS handlers
import { CommandHandlers, QueryHandlers } from './application/handlers';
import { QueueingConfluentKafkaConnectionHealthCheckScheduler } from './application/schedulers/ConnectionHealthCheck.scheduler';

@Module({
  imports: [
    CqrsModule,
    ClickHouseModule,
    TypeOrmModule.forFeature([QueueConfluentKafkaInstanceEntity]),
  ],
  controllers: [QueueConfluentKafkaMonitoringController],
  providers: [
    // Repository bindings - interface → implementation
    {
      provide: QUEUE_CONFLUENT_KAFKA_INSTANCE_REPOSITORY,
      useClass: QueueConfluentKafkaInstanceRepository,
    },
    {
      provide: QUEUE_CONFLUENT_KAFKA_METRICS_REPOSITORY,
      useClass: QueueConfluentKafkaMetricsRepository,
    },

    // Also register concrete classes for direct injection
    QueueConfluentKafkaInstanceRepository,
    QueueConfluentKafkaMetricsRepository,

    // Command & Query Handlers
    ...CommandHandlers,
    ...QueryHandlers,
    // Per-minute connection health-check scheduler
    QueueingConfluentKafkaConnectionHealthCheckScheduler,
  ],
  exports: [
    // Export injection tokens for use in application layer
    QUEUE_CONFLUENT_KAFKA_INSTANCE_REPOSITORY,
    QUEUE_CONFLUENT_KAFKA_METRICS_REPOSITORY,

    // Export concrete classes
    QueueConfluentKafkaInstanceRepository,
    QueueConfluentKafkaMetricsRepository,
  ],
})
export class QueueConfluentKafkaModule {}
