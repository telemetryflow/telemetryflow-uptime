import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ApiKeysModule } from "@/modules/api-keys";

import { DeploymentEntity } from "./infrastructure/persistence/entities";
import { DeploymentRepository } from "./infrastructure/persistence/DeploymentRepository";
import { DeploymentEventWriteRepository } from "./infrastructure/persistence/DeploymentEventWriteRepository";
import { DeploymentEventReadRepository } from "./infrastructure/persistence/DeploymentEventReadRepository";
import { DEPLOYMENT_REPOSITORY } from "./domain/repositories/IDeploymentRepository";
import { DEPLOYMENT_EVENT_WRITE_REPOSITORY } from "./domain/repositories/IDeploymentEventWriteRepository";
import { DEPLOYMENT_EVENT_READ_REPOSITORY } from "./domain/repositories/IDeploymentEventReadRepository";
import { RecordDeploymentService } from "./application/services/RecordDeploymentService";
import { DeploymentQueryService } from "./application/services/DeploymentQueryService";
import { DeploymentsController } from "./presentation/controllers/Deployments.controller";
import { DeploymentIngestController } from "./presentation/controllers/DeploymentIngest.controller";
// Distributed sliding-window limiter (depends only on the @Global CacheService);
// used to cap deployment-ingest throughput per organization.
import { RateLimiterService } from "@/modules/auth/services/rate-limiter.service";

/**
 * Deployment Tracking Module — Phase 1 (core model + generic ingest).
 *
 * Deployment STATE in PostgreSQL (`deployments`); append-only status timeline in
 * ClickHouse (`deployment_events`, via the globally-provided ClickHouseService).
 * Reads are JWT + permission guarded (`deployments:read`); ingest
 * (`POST /api/v2/deployments`) is authenticated by an ingestion key via
 * ApiKeysModule's IngestionAuthGuard. `deployments.*` domain events are published
 * over the CqrsModule EventBus (NATS) for release correlation + alerting.
 */
@Module({
  imports: [
    CqrsModule,
    TypeOrmModule.forFeature([DeploymentEntity]),
    ApiKeysModule,
  ],
  controllers: [DeploymentsController, DeploymentIngestController],
  providers: [
    { provide: DEPLOYMENT_REPOSITORY, useClass: DeploymentRepository },
    {
      provide: DEPLOYMENT_EVENT_WRITE_REPOSITORY,
      useClass: DeploymentEventWriteRepository,
    },
    {
      provide: DEPLOYMENT_EVENT_READ_REPOSITORY,
      useClass: DeploymentEventReadRepository,
    },
    RecordDeploymentService,
    DeploymentQueryService,
    RateLimiterService,
  ],
  exports: [RecordDeploymentService],
})
export class DeploymentTrackingModule {}
