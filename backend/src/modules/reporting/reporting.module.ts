import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { CqrsModule } from "@nestjs/cqrs";
import { ScheduleModule } from "@nestjs/schedule";
import { AlertingModule } from "../alerting/alerting.module";
import { UptimeModule } from "../monitoring/uptime/uptime.module";

// Domain
import { REPORT_DEFINITION_REPOSITORY } from "./domain/repositories/IReportDefinitionRepository";
import { REPORT_EXECUTION_REPOSITORY } from "./domain/repositories/IReportExecutionRepository";

// Infrastructure - Entities
import {
  ReportDefinitionEntity,
  ReportExecutionEntity,
} from "./infrastructure/entities";

// Alerting entities (cross-module read-only access for report generation)
import { AlertInstanceEntity } from "../alerting/infrastructure/entities/AlertInstance.entity";
import { AlertRuleEntity } from "../alerting/infrastructure/entities/AlertRule.entity";

// Uptime entities (cross-module read-only access for report generation)
import { MonitorEntity } from "../monitoring/uptime/infrastructure/persistence/entities/Monitor.entity";
import { UptimeCheckEntity } from "../monitoring/uptime/infrastructure/persistence/entities/UptimeCheck.entity";

// IAM entities (cross-module read-only access for user management report section)
import { UserEntity } from "../iam/infrastructure/persistence/entities/User.entity";

// VM entities (cross-module read-only access for utilization report section)
import { VirtualMachineEntity } from "../monitoring/vm/infrastructure/persistence/entities/VirtualMachine.entity";

// Infrastructure - Repositories
import {
  ReportDefinitionRepository,
  ReportExecutionRepository,
} from "./infrastructure/repositories";

// Infrastructure - Schedulers
import { ReportGenerationScheduler } from "./infrastructure/schedulers/ReportGeneration.scheduler";

// Application - Handlers
import { REPORTING_HANDLERS } from "./application/handlers";

// Application - Services
import { ReportEngineService } from "./application/services";
import {
  UtilizationSectionService,
  ReliabilitySectionService,
  AlertingSectionService,
  UserManagementSectionService,
  UptimeSectionService,
} from "./application/services/sections";

// Presentation - Controllers
import { ReportController } from "./presentation/controllers";

// Notification (for email in controller)
import { SMTPEmailProvider } from "../notification/infrastructure/providers";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ReportDefinitionEntity,
      ReportExecutionEntity,
      AlertInstanceEntity,
      AlertRuleEntity,
      MonitorEntity,
      UptimeCheckEntity,
      UserEntity,
      VirtualMachineEntity,
    ]),
    CqrsModule,
    ScheduleModule.forRoot(),
    AlertingModule,
    UptimeModule,
  ],
  controllers: [ReportController],
  providers: [
    // Repository bindings
    {
      provide: REPORT_DEFINITION_REPOSITORY,
      useClass: ReportDefinitionRepository,
    },
    {
      provide: REPORT_EXECUTION_REPOSITORY,
      useClass: ReportExecutionRepository,
    },
    // Command & Query Handlers
    ...REPORTING_HANDLERS,
    // Services
    ReportEngineService,
    UtilizationSectionService,
    ReliabilitySectionService,
    AlertingSectionService,
    UserManagementSectionService,
    UptimeSectionService,
    // Schedulers
    ReportGenerationScheduler,
    // Email provider (for SMTP test endpoint in controller)
    SMTPEmailProvider,
  ],
  exports: [
    ReportEngineService,
    REPORT_DEFINITION_REPOSITORY,
    REPORT_EXECUTION_REPOSITORY,
  ],
})
export class ReportingModule {}
