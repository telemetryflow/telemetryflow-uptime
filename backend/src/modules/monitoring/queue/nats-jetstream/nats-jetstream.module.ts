import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClickHouseModule } from '../../../../shared/clickhouse/clickhouse.module';
import { NatsJetstreamInstanceEntity } from './infrastructure/persistence/entities/NatsJetstreamInstance.entity';

import {
  NATS_JETSTREAM_INSTANCE_REPOSITORY,
  NATS_JETSTREAM_METRICS_REPOSITORY,
} from './domain/repositories';

import { NatsJetstreamInstanceRepository } from './infrastructure/persistence/repositories/NatsJetstreamInstanceRepository';
import { NatsJetstreamMetricsRepository } from './infrastructure/persistence/repositories/NatsJetstreamMetricsRepository';

import { NatsJetstreamController } from './presentation/controllers';
import { CommandHandlers, QueryHandlers } from './application/handlers';
import { NatsJetstreamConnectionHealthCheckScheduler } from './application/schedulers/ConnectionHealthCheck.scheduler';

@Module({
  imports: [
    CqrsModule,
    ClickHouseModule,
    TypeOrmModule.forFeature([NatsJetstreamInstanceEntity]),
  ],
  controllers: [NatsJetstreamController],
  providers: [
    {
      provide: NATS_JETSTREAM_INSTANCE_REPOSITORY,
      useClass: NatsJetstreamInstanceRepository,
    },
    {
      provide: NATS_JETSTREAM_METRICS_REPOSITORY,
      useClass: NatsJetstreamMetricsRepository,
    },
    NatsJetstreamInstanceRepository,
    NatsJetstreamMetricsRepository,
    ...CommandHandlers,
    ...QueryHandlers,
    // Per-minute connection health-check scheduler
    NatsJetstreamConnectionHealthCheckScheduler,
  ],
  exports: [
    NATS_JETSTREAM_INSTANCE_REPOSITORY,
    NATS_JETSTREAM_METRICS_REPOSITORY,
    NatsJetstreamInstanceRepository,
    NatsJetstreamMetricsRepository,
  ],
})
export class NatsJetstreamModule {}
