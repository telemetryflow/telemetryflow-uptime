import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClickHouseModule } from '../../../../shared/clickhouse/clickhouse.module';
import { NatsCoreInstanceEntity } from './infrastructure/persistence/entities/NatsCoreInstance.entity';

import {
  NATS_CORE_INSTANCE_REPOSITORY,
  NATS_CORE_METRICS_REPOSITORY,
} from './domain/repositories';

import { NatsCoreInstanceRepository } from './infrastructure/persistence/repositories/NatsCoreInstanceRepository';
import { NatsCoreMetricsRepository } from './infrastructure/persistence/repositories/NatsCoreMetricsRepository';

import { NatsCoreController } from './presentation/controllers';
import { CommandHandlers, QueryHandlers } from './application/handlers';
import { NatsCoreConnectionHealthCheckScheduler } from './application/schedulers/ConnectionHealthCheck.scheduler';

@Module({
  imports: [
    CqrsModule,
    ClickHouseModule,
    TypeOrmModule.forFeature([NatsCoreInstanceEntity]),
  ],
  controllers: [NatsCoreController],
  providers: [
    {
      provide: NATS_CORE_INSTANCE_REPOSITORY,
      useClass: NatsCoreInstanceRepository,
    },
    {
      provide: NATS_CORE_METRICS_REPOSITORY,
      useClass: NatsCoreMetricsRepository,
    },
    NatsCoreInstanceRepository,
    NatsCoreMetricsRepository,
    ...CommandHandlers,
    ...QueryHandlers,
    // Per-minute connection health-check scheduler
    NatsCoreConnectionHealthCheckScheduler,
  ],
  exports: [
    NATS_CORE_INSTANCE_REPOSITORY,
    NATS_CORE_METRICS_REPOSITORY,
    NatsCoreInstanceRepository,
    NatsCoreMetricsRepository,
  ],
})
export class NatsCoreModule {}
