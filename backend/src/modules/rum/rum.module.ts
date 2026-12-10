import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CqrsModule } from '@nestjs/cqrs';
import { ConfigModule } from '@nestjs/config';

import { RumAppEntity } from './infrastructure/entities/RumApp.entity';
import { RumAppRepository } from './infrastructure/persistence/RumApp.repository';
import { RumQueryRepository } from './infrastructure/persistence/RumQuery.repository';
import { RUM_APP_REPOSITORY, RUM_QUERY_REPOSITORY } from './domain';
import { CommandHandlers, QueryHandlers } from './application/handlers';
import { RumIngestController } from './presentation/controllers/RumIngest.controller';
import { RumAppsController } from './presentation/controllers/RumApps.controller';
import { RumReadController } from './presentation/controllers/RumRead.controller';
import { RumIngestionAuthGuard } from './presentation/guards/RumIngestionAuth.guard';
import {
  RumBeaconNormalizer,
  RumIngestWriter,
  RumRateLimiter,
  RUM_RATE_LIMITER_SERVICE,
} from './presentation/services';
import { RumWatchdogService } from './application/services/RumWatchdog.service';
import { RumWatchdogScheduler } from './infrastructure/schedulers/RumWatchdog.scheduler';

/**
 * RUM module.
 * - Wave 2: domain & application wiring (repositories bound by string/symbol token).
 * - Wave 3: browser-safe OTLP/beacon ingestion edge (public-key auth + origin
 *   allowlist). The ingestion guard, normalizer, writer and per-app rate limiter
 *   are all self-contained here. ClickHouseService is available globally
 *   (@Global ClickHouseModule), so no explicit import is needed for the writer/read repo.
 */
@Module({
  imports: [TypeOrmModule.forFeature([RumAppEntity]), CqrsModule, ConfigModule],
  controllers: [RumIngestController, RumAppsController, RumReadController],
  providers: [
    { provide: RUM_APP_REPOSITORY, useClass: RumAppRepository },
    { provide: RUM_QUERY_REPOSITORY, useClass: RumQueryRepository },
    { provide: RUM_RATE_LIMITER_SERVICE, useClass: RumRateLimiter },
    RumIngestionAuthGuard,
    RumBeaconNormalizer,
    RumIngestWriter,
    // Wave 8 — scheduled watchdog/monitors (gated by RUM_WATCHDOG_ENABLED).
    RumWatchdogService,
    RumWatchdogScheduler,
    ...CommandHandlers,
    ...QueryHandlers,
  ],
  exports: [RUM_APP_REPOSITORY, RUM_QUERY_REPOSITORY],
})
export class RumModule {}
