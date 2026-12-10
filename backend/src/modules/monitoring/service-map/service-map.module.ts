import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { CqrsModule } from "@nestjs/cqrs";
import { ScheduleModule } from "@nestjs/schedule";

import { ServiceEntity } from "./infrastructure/persistence/entities/Service.entity";
import { ServiceDependencyEntity } from "./infrastructure/persistence/entities/ServiceDependency.entity";
import { ServiceMetricEntity } from "./infrastructure/persistence/entities/ServiceMetric.entity";
import { ServiceMapController } from "./presentation/controllers/ServiceMap.controller";
import { ServiceRepository } from "./infrastructure/persistence/ServiceRepository";
import { ServiceDependencyRepository } from "./infrastructure/persistence/ServiceDependencyRepository";
import {
  ServiceMetricRepository,
  SERVICE_METRIC_REPOSITORY,
} from "./infrastructure/persistence/ServiceMetricRepository";

// Domain
import {
  SERVICE_REPOSITORY,
  SERVICE_DEPENDENCY_REPOSITORY,
} from "./domain/repositories";

// Application
import { CommandHandlers, QueryHandlers } from "./application/handlers";
import { InfraHealthProbeService } from "./application/services/InfraHealthProbe.service";
import { SyncK8sServicesHandler } from "./application/handlers/SyncK8sServices.handler";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ServiceEntity,
      ServiceDependencyEntity,
      ServiceMetricEntity,
    ]),
    CqrsModule,
    ScheduleModule.forRoot(),
  ],
  controllers: [ServiceMapController],
  providers: [
    // Repository bindings
    {
      provide: SERVICE_REPOSITORY,
      useClass: ServiceRepository,
    },
    {
      provide: SERVICE_DEPENDENCY_REPOSITORY,
      useClass: ServiceDependencyRepository,
    },
    {
      provide: SERVICE_METRIC_REPOSITORY,
      useClass: ServiceMetricRepository,
    },
    ServiceRepository,
    ServiceDependencyRepository,
    ServiceMetricRepository,
    // Infrastructure health probe (runs every 30s, upserts to service_map_infra_health)
    InfraHealthProbeService,
    // K8S→ServiceMap auto-sync (runs every 2 minutes)
    SyncK8sServicesHandler,
    // Command & Query Handlers
    ...CommandHandlers,
    ...QueryHandlers,
  ],
  exports: [
    SERVICE_REPOSITORY,
    SERVICE_DEPENDENCY_REPOSITORY,
    SERVICE_METRIC_REPOSITORY,
    ServiceRepository,
    ServiceDependencyRepository,
    ServiceMetricRepository,
  ],
})
export class ServiceMapModule {}
