import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClickHouseModule } from '../../../../shared/clickhouse/clickhouse.module';
import { CacheValkeyInstanceEntity } from './infrastructure/persistence/entities/CacheValkeyInstance.entity';

// Domain - injection tokens
import {
  CACHE_VALKEY_INSTANCE_REPOSITORY,
  CACHE_VALKEY_METRICS_REPOSITORY,
} from './domain/repositories';

// Infrastructure - repositories
import { CacheValkeyInstanceRepository } from './infrastructure/persistence/repositories/CacheValkeyInstanceRepository';
import { CacheValkeyMetricsRepository } from './infrastructure/persistence/repositories/CacheValkeyMetricsRepository';

// Presentation - controllers
import { CacheValkeyMonitoringController } from './presentation/controllers';

// Application - CQRS handlers
import { CommandHandlers, QueryHandlers } from './application/handlers';
import { CacheValkeyConnectionHealthCheckScheduler } from './application/schedulers/ConnectionHealthCheck.scheduler';

@Module({
  imports: [
    CqrsModule,
    ClickHouseModule,
    TypeOrmModule.forFeature([CacheValkeyInstanceEntity]),
  ],
  controllers: [CacheValkeyMonitoringController],
  providers: [
    // Repository bindings - interface → implementation
    {
      provide: CACHE_VALKEY_INSTANCE_REPOSITORY,
      useClass: CacheValkeyInstanceRepository,
    },
    {
      provide: CACHE_VALKEY_METRICS_REPOSITORY,
      useClass: CacheValkeyMetricsRepository,
    },

    // Also register concrete classes for direct injection
    CacheValkeyInstanceRepository,
    CacheValkeyMetricsRepository,

    // Command & Query Handlers
    ...CommandHandlers,
    ...QueryHandlers,
    // Per-minute connection health-check scheduler
    CacheValkeyConnectionHealthCheckScheduler,
  ],
  exports: [
    // Export injection tokens for use in application layer
    CACHE_VALKEY_INSTANCE_REPOSITORY,
    CACHE_VALKEY_METRICS_REPOSITORY,

    // Export concrete classes
    CacheValkeyInstanceRepository,
    CacheValkeyMetricsRepository,
  ],
})
export class CacheValkeyModule {}
