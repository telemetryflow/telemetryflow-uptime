import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClickHouseModule } from '../../../../shared/clickhouse/clickhouse.module';
import { QueueMqttInstanceEntity } from './infrastructure/persistence/entities/QueueMqttInstance.entity';

// Domain - injection tokens
import {
  QUEUE_MQTT_INSTANCE_REPOSITORY,
  QUEUE_MQTT_METRICS_REPOSITORY,
} from './domain/repositories';

// Infrastructure - repositories
import { QueueMqttInstanceRepository } from './infrastructure/persistence/repositories/QueueMqttInstanceRepository';
import { QueueMqttMetricsRepository } from './infrastructure/persistence/repositories/QueueMqttMetricsRepository';

// Presentation - controllers
import { QueueMqttMonitoringController } from './presentation/controllers';

// Application - CQRS handlers
import { CommandHandlers, QueryHandlers } from './application/handlers';
import { QueueingMqttConnectionHealthCheckScheduler } from './application/schedulers/ConnectionHealthCheck.scheduler';

@Module({
  imports: [
    CqrsModule,
    ClickHouseModule,
    TypeOrmModule.forFeature([QueueMqttInstanceEntity]),
  ],
  controllers: [QueueMqttMonitoringController],
  providers: [
    // Repository bindings - interface → implementation
    {
      provide: QUEUE_MQTT_INSTANCE_REPOSITORY,
      useClass: QueueMqttInstanceRepository,
    },
    {
      provide: QUEUE_MQTT_METRICS_REPOSITORY,
      useClass: QueueMqttMetricsRepository,
    },

    // Also register concrete classes for direct injection
    QueueMqttInstanceRepository,
    QueueMqttMetricsRepository,

    // Command & Query Handlers
    ...CommandHandlers,
    ...QueryHandlers,
    // Per-minute connection health-check scheduler
    QueueingMqttConnectionHealthCheckScheduler,
  ],
  exports: [
    // Export injection tokens for use in application layer
    QUEUE_MQTT_INSTANCE_REPOSITORY,
    QUEUE_MQTT_METRICS_REPOSITORY,

    // Export concrete classes
    QueueMqttInstanceRepository,
    QueueMqttMetricsRepository,
  ],
})
export class QueueMqttModule {}
