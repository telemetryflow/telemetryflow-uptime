import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ScheduleModule } from "@nestjs/schedule";
import { ApiKeysModule } from "@/modules/api-keys";
import { SubscriptionModule } from "@/modules/subscription/subscription.module";
import { FeatureGuard } from "@/shared/entitlement/feature.guard";
import { RateLimiterService } from "@/modules/auth/services/rate-limiter.service";

import { FlareEntity } from "./infrastructure/entities/Flare.entity";
import { FlareRepository } from "./infrastructure/repositories/FlareRepository";
import { FLARE_REPOSITORY } from "./domain/repositories/IFlareRepository";
import { INCIDENT_LOOKUP_PORT } from "./domain/ports/IIncidentLookupPort";
import { IncidentLookupAdapter } from "./infrastructure/ports/IncidentLookupAdapter";
import { FlareIngestService } from "./application/services/FlareIngestService";
import { FlareQueryService } from "./application/services/FlareQueryService";
import { FlareRetentionService } from "./application/services/FlareRetentionService";
import { FlareScanService } from "./application/services/FlareScanService";
import { FlareMaintenanceScheduler } from "./infrastructure/schedulers/FlareMaintenance.scheduler";
import { FlareIngestController } from "./presentation/controllers/FlareIngest.controller";
import { FlaresController } from "./presentation/controllers/Flares.controller";
import { FlareRateLimitGuard } from "./guards/FlareRateLimit.guard";

/**
 * Flare module — agent diagnostic-bundle ingest + retrieval for Incident
 * Response Management.
 *
 * A standalone top-level module (it does not touch the paid IrmModule's DI
 * graph). Ingest (`POST /api/v2/irm/flares`) is ingestion-key authenticated via
 * ApiKeysModule's IngestionAuthGuard; reads (`GET /api/v2/irm/flares…`) are JWT +
 * permission guarded and gated by the `incident_response` feature (FeatureGuard
 * needs SubscriptionModule). Flare archives persist as `bytea` in PostgreSQL
 * (v1). The HTTP path keeps the `irm/flares` prefix because flares are an IRM
 * concept, even though the code module is top-level.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([FlareEntity]),
    ScheduleModule.forRoot(),
    ApiKeysModule,
    SubscriptionModule,
  ],
  controllers: [FlareIngestController, FlaresController],
  providers: [
    { provide: FLARE_REPOSITORY, useClass: FlareRepository },
    { provide: INCIDENT_LOOKUP_PORT, useClass: IncidentLookupAdapter },
    FlareIngestService,
    FlareQueryService,
    FlareRetentionService,
    FlareScanService,
    FlareMaintenanceScheduler,
    RateLimiterService,
    FlareRateLimitGuard,
    FeatureGuard,
  ],
})
export class FlareModule {}
