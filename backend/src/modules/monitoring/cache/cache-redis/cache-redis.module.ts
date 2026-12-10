import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClickHouseModule } from '../../../../shared/clickhouse/clickhouse.module';
import { CacheRedisInstanceEntity } from './infrastructure/persistence/entities/CacheRedisInstance.entity';

// Domain - injection tokens
import {
  CACHE_REDIS_INSTANCE_REPOSITORY,
  CACHE_REDIS_METRICS_REPOSITORY,
} from './domain/repositories';

// Infrastructure - repositories
import { CacheRedisInstanceRepository } from './infrastructure/persistence/repositories/CacheRedisInstanceRepository';
import { CacheRedisMetricsRepository } from './infrastructure/persistence/repositories/CacheRedisMetricsRepository';

// Presentation - controllers
import { CacheRedisMonitoringController } from './presentation/controllers';

// Application - CQRS handlers
import { CommandHandlers, QueryHandlers } from './application/handlers';
import { CacheRedisConnectionHealthCheckScheduler } from './application/schedulers/ConnectionHealthCheck.scheduler';

@Module({
  imports: [
    CqrsModule,
    ClickHouseModule,
    TypeOrmModule.forFeature([CacheRedisInstanceEntity]),
  ],
  controllers: [CacheRedisMonitoringController],
  providers: [
    // Repository bindings - interface → implementation
    {
      provide: CACHE_REDIS_INSTANCE_REPOSITORY,
      useClass: CacheRedisInstanceRepository,
    },
    {
      provide: CACHE_REDIS_METRICS_REPOSITORY,
      useClass: CacheRedisMetricsRepository,
    },

    // Also register concrete classes for direct injection
    CacheRedisInstanceRepository,
    CacheRedisMetricsRepository,

    // Command & Query Handlers
    ...CommandHandlers,
    ...QueryHandlers,
    // Per-minute connection health-check scheduler
    CacheRedisConnectionHealthCheckScheduler,
  ],
  exports: [
    // Export injection tokens for use in application layer
    CACHE_REDIS_INSTANCE_REPOSITORY,
    CACHE_REDIS_METRICS_REPOSITORY,

    // Export concrete classes
    CacheRedisInstanceRepository,
    CacheRedisMetricsRepository,
  ],
})
export class CacheRedisModule {}
