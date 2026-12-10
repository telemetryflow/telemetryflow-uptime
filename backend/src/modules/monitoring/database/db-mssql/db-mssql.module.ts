import { Module } from "@nestjs/common";
import { CqrsModule } from "@nestjs/cqrs";
import { TypeOrmModule } from "@nestjs/typeorm";
import { MssqlInstanceEntity } from "./domain/entities/mssql-instance.entity";
import { MssqlMonitoringRuleEntity } from "./domain/entities/mssql-monitoring-rule.entity";
import { TypeormMssqlInstanceRepository } from "./infrastructure/persistence/repositories/MssqlInstanceRepository";
import { TypeormMonitoringRuleRepository } from "./infrastructure/persistence/repositories/MonitoringRuleRepository";
import { MssqlMetricsCHRepository } from "./infrastructure/persistence/repositories/MssqlMetricsCH.repository";
import { MssqlQueryCHRepository } from "./infrastructure/persistence/repositories/MssqlQueryCH.repository";
import { MssqlWaitCHRepository } from "./infrastructure/persistence/repositories/MssqlWaitCH.repository";
import {
  RegisterMssqlInstanceHandler,
  UpdateMssqlInstanceHandler,
  DeregisterMssqlInstanceHandler,
  TestMssqlConnectionHandler,
  CreateMonitoringRuleHandler,
  UpdateMonitoringRuleHandler,
  DeleteMonitoringRuleHandler,
  GetMssqlInstanceHandler,
  ListMssqlInstancesHandler,
  GetMssqlInstanceMetricsHandler,
  GetMssqlInstanceMetricsSummaryHandler,
  ListMssqlQueryStatsHandler,
  GetMssqlQueryDetailHandler,
  GetMssqlWaitStatsHandler,
  GetMssqlWaitStatsTrendHandler,
  GetMssqlInstanceStatsHandler,
  ListMonitoringRulesHandler,
} from "./application/handlers/handlers";
import { MssqlMonitoringController } from "./presentation/controllers/MssqlMonitoring.controller";

const CommandHandlers = [
  RegisterMssqlInstanceHandler,
  UpdateMssqlInstanceHandler,
  DeregisterMssqlInstanceHandler,
  TestMssqlConnectionHandler,
  CreateMonitoringRuleHandler,
  UpdateMonitoringRuleHandler,
  DeleteMonitoringRuleHandler,
];

const QueryHandlers = [
  GetMssqlInstanceHandler,
  ListMssqlInstancesHandler,
  GetMssqlInstanceMetricsHandler,
  GetMssqlInstanceMetricsSummaryHandler,
  ListMssqlQueryStatsHandler,
  GetMssqlQueryDetailHandler,
  GetMssqlWaitStatsHandler,
  GetMssqlWaitStatsTrendHandler,
  GetMssqlInstanceStatsHandler,
  ListMonitoringRulesHandler,
];

@Module({
  imports: [
    CqrsModule,
    TypeOrmModule.forFeature([MssqlInstanceEntity, MssqlMonitoringRuleEntity]),
  ],
  controllers: [MssqlMonitoringController],
  providers: [
    ...CommandHandlers,
    ...QueryHandlers,
    TypeormMssqlInstanceRepository,
    TypeormMonitoringRuleRepository,
    MssqlMetricsCHRepository,
    MssqlQueryCHRepository,
    MssqlWaitCHRepository,
  ],
  exports: [
    TypeormMssqlInstanceRepository,
    TypeormMonitoringRuleRepository,
    MssqlMetricsCHRepository,
    MssqlQueryCHRepository,
    MssqlWaitCHRepository,
  ],
})
export class DbMssqlModule {}
