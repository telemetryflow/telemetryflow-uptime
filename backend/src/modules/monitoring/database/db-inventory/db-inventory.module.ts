import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ScheduleModule } from "@nestjs/schedule";

import { DatabaseInstanceEntity } from "./infrastructure/persistence/entities/DatabaseInstance.entity";
import { DatabaseInstanceTagEntity } from "./infrastructure/persistence/entities/DatabaseInstanceTag.entity";
import { DatabaseMonitoringRuleEntity } from "./infrastructure/persistence/entities/DatabaseMonitoringRule.entity";

import { DatabaseInstanceRepository } from "./infrastructure/persistence/repositories/DatabaseInstance.repository";
import { InstanceTagRepository } from "./infrastructure/persistence/repositories/InstanceTag.repository";
import { MonitoringRuleRepository } from "./infrastructure/persistence/repositories/MonitoringRule.repository";
import { InventoryEventCHRepository } from "./infrastructure/persistence/repositories/InventoryEventCH.repository";

import { DATABASE_INSTANCE_REPOSITORY } from "./domain/repositories/IDatabaseInstanceRepository";
import { INSTANCE_TAG_REPOSITORY } from "./domain/repositories/IInstanceTagRepository";
import { MONITORING_RULE_REPOSITORY } from "./domain/repositories/IMonitoringRuleRepository";
import { INVENTORY_EVENT_REPOSITORY } from "./domain/repositories/IInventoryEventRepository";

import { CredentialEncryptionService } from "./application/services/CredentialEncryption.service";
import { ConnectionTesterService } from "./application/services/ConnectionTester.service";
import { TypeMetadataRegistryService } from "./application/services/TypeMetadataRegistry.service";
import { ConnectionConfigValidatorService } from "./application/services/ConnectionConfigValidator.service";

import { CommandHandlers, QueryHandlers } from "./application/handlers";

import { StaleInstanceDetectorScheduler } from "./schedulers/StaleInstanceDetector.scheduler";
import { MaintenanceExpiryScheduler } from "./schedulers/MaintenanceExpiry.scheduler";
import { InventoryAlertEvaluationScheduler } from "./schedulers/InventoryAlertEvaluation.scheduler";
import { ConnectionHealthCheckScheduler } from "./schedulers/ConnectionHealthCheck.scheduler";

import { InventoryController } from "./presentation/controllers/Inventory.controller";

@Module({
  imports: [
    CqrsModule,
    ScheduleModule.forRoot(),
    TypeOrmModule.forFeature([
      DatabaseInstanceEntity,
      DatabaseInstanceTagEntity,
      DatabaseMonitoringRuleEntity,
    ]),
  ],
  controllers: [InventoryController],
  providers: [
    // Repository bindings
    {
      provide: DATABASE_INSTANCE_REPOSITORY,
      useClass: DatabaseInstanceRepository,
    },
    { provide: INSTANCE_TAG_REPOSITORY, useClass: InstanceTagRepository },
    { provide: MONITORING_RULE_REPOSITORY, useClass: MonitoringRuleRepository },
    {
      provide: INVENTORY_EVENT_REPOSITORY,
      useClass: InventoryEventCHRepository,
    },
    DatabaseInstanceRepository,
    InstanceTagRepository,
    MonitoringRuleRepository,
    InventoryEventCHRepository,
    // Application services
    CredentialEncryptionService,
    ConnectionTesterService,
    TypeMetadataRegistryService,
    ConnectionConfigValidatorService,
    // CQRS handlers
    ...CommandHandlers,
    ...QueryHandlers,
    // Schedulers
    StaleInstanceDetectorScheduler,
    MaintenanceExpiryScheduler,
    InventoryAlertEvaluationScheduler,
    ConnectionHealthCheckScheduler,
  ],
  exports: [
    DATABASE_INSTANCE_REPOSITORY,
    INSTANCE_TAG_REPOSITORY,
    MONITORING_RULE_REPOSITORY,
    INVENTORY_EVENT_REPOSITORY,
    DatabaseInstanceRepository,
    InstanceTagRepository,
    MonitoringRuleRepository,
    CredentialEncryptionService,
    TypeMetadataRegistryService,
  ],
})
export class DbInventoryModule {}
