import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { CqrsModule } from "@nestjs/cqrs";
import { AlertingModule } from "../alerting/alerting.module";

// Domain
import { DASHBOARD_REPOSITORY } from "./domain";

// Infrastructure
import { DashboardEntity, SharedGraphEntity } from "./infrastructure/entities";
import { DashboardRepository } from "./infrastructure/repositories";

// Application
import {
  DashboardCommandHandlers,
  DashboardQueryHandlers,
} from "./application/handlers";
import {
  WidgetDataService,
  DashboardTemplateService,
} from "./application/services";
import { DashboardImportExportService } from "./application/services/DashboardImportExport.service";

// Presentation
import {
  DashboardController,
  PublicDashboardController,
  WidgetController,
  DashboardTemplateController,
  SharedGraphController,
  PublicGraphController,
  ShortGraphController,
} from "./presentation/controllers";
import { SharedGraphService } from "./application/services/SharedGraph.service";

@Module({
  imports: [
    TypeOrmModule.forFeature([DashboardEntity, SharedGraphEntity]),
    CqrsModule,
    AlertingModule,
  ],
  controllers: [
    DashboardController,
    PublicDashboardController,
    WidgetController,
    DashboardTemplateController,
    SharedGraphController,
    PublicGraphController,
    ShortGraphController,
  ],
  providers: [
    // Repository
    {
      provide: DASHBOARD_REPOSITORY,
      useClass: DashboardRepository,
    },
    // Services
    WidgetDataService,
    DashboardTemplateService,
    DashboardImportExportService,
    SharedGraphService,
    // Command Handlers
    ...DashboardCommandHandlers,
    // Query Handlers
    ...DashboardQueryHandlers,
  ],
  exports: [
    DASHBOARD_REPOSITORY,
    WidgetDataService,
    DashboardTemplateService,
    DashboardImportExportService,
    SharedGraphService,
  ],
})
export class DashboardModule {}
