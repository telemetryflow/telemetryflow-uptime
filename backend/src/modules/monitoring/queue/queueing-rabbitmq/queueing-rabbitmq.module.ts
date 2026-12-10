import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClickHouseModule } from '../../../../shared/clickhouse/clickhouse.module';
import { QueueRabbitmqInstanceEntity } from './infrastructure/persistence/entities/QueueRabbitmqInstance.entity';

// Domain - injection tokens
import {
  QUEUE_RABBITMQ_INSTANCE_REPOSITORY,
  QUEUE_RABBITMQ_METRICS_REPOSITORY,
} from './domain/repositories';

// Infrastructure - repositories
import { QueueRabbitmqInstanceRepository } from './infrastructure/persistence/repositories/QueueRabbitmqInstanceRepository';
import { QueueRabbitmqMetricsRepository } from './infrastructure/persistence/repositories/QueueRabbitmqMetricsRepository';

// Presentation - controllers
import { QueueRabbitmqMonitoringController } from './presentation/controllers';

// Application - CQRS handlers
import { CommandHandlers, QueryHandlers } from './application/handlers';
import { QueueingRabbitmqConnectionHealthCheckScheduler } from './application/schedulers/ConnectionHealthCheck.scheduler';

@Module({
  imports: [
    CqrsModule,
    ClickHouseModule,
    TypeOrmModule.forFeature([QueueRabbitmqInstanceEntity]),
  ],
  controllers: [QueueRabbitmqMonitoringController],
  providers: [
    // Repository bindings - interface → implementation
    {
      provide: QUEUE_RABBITMQ_INSTANCE_REPOSITORY,
      useClass: QueueRabbitmqInstanceRepository,
    },
    {
      provide: QUEUE_RABBITMQ_METRICS_REPOSITORY,
      useClass: QueueRabbitmqMetricsRepository,
    },

    // Also register concrete classes for direct injection
    QueueRabbitmqInstanceRepository,
    QueueRabbitmqMetricsRepository,

    // Command & Query Handlers
    ...CommandHandlers,
    ...QueryHandlers,
    // Per-minute connection health-check scheduler
    QueueingRabbitmqConnectionHealthCheckScheduler,
  ],
  exports: [
    // Export injection tokens for use in application layer
    QUEUE_RABBITMQ_INSTANCE_REPOSITORY,
    QUEUE_RABBITMQ_METRICS_REPOSITORY,

    // Export concrete classes
    QueueRabbitmqInstanceRepository,
    QueueRabbitmqMetricsRepository,
  ],
})
export class QueueRabbitmqModule {}
