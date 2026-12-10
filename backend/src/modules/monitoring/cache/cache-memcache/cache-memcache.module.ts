import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClickHouseModule } from '../../../../shared/clickhouse/clickhouse.module';
import { CacheMemcacheInstanceEntity } from './infrastructure/persistence/entities/CacheMemcacheInstance.entity';

// Domain - injection tokens
import {
  CACHE_MEMCACHE_INSTANCE_REPOSITORY,
  CACHE_MEMCACHE_METRICS_REPOSITORY,
} from './domain/repositories';

// Infrastructure - repositories
import { CacheMemcacheInstanceRepository } from './infrastructure/persistence/repositories/CacheMemcacheInstanceRepository';
import { CacheMemcacheMetricsRepository } from './infrastructure/persistence/repositories/CacheMemcacheMetricsRepository';

// Presentation - controllers
import { CacheMemcacheMonitoringController } from './presentation/controllers';

// Application - CQRS handlers
import { CommandHandlers, QueryHandlers } from './application/handlers';
import { CacheMemcacheConnectionHealthCheckScheduler } from './application/schedulers/ConnectionHealthCheck.scheduler';

@Module({
  imports: [
    CqrsModule,
    ClickHouseModule,
    TypeOrmModule.forFeature([CacheMemcacheInstanceEntity]),
  ],
  controllers: [CacheMemcacheMonitoringController],
  providers: [
    // Repository bindings - interface → implementation
    {
      provide: CACHE_MEMCACHE_INSTANCE_REPOSITORY,
      useClass: CacheMemcacheInstanceRepository,
    },
    {
      provide: CACHE_MEMCACHE_METRICS_REPOSITORY,
      useClass: CacheMemcacheMetricsRepository,
    },

    // Also register concrete classes for direct injection
    CacheMemcacheInstanceRepository,
    CacheMemcacheMetricsRepository,

    // Command & Query Handlers
    ...CommandHandlers,
    ...QueryHandlers,
    // Per-minute connection health-check scheduler
    CacheMemcacheConnectionHealthCheckScheduler,
  ],
  exports: [
    // Export injection tokens for use in application layer
    CACHE_MEMCACHE_INSTANCE_REPOSITORY,
    CACHE_MEMCACHE_METRICS_REPOSITORY,

    // Export concrete classes
    CacheMemcacheInstanceRepository,
    CacheMemcacheMetricsRepository,
  ],
})
export class CacheMemcacheModule {}
