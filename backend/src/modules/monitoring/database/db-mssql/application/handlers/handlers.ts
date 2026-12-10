import { CommandHandler, ICommandHandler, QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Injectable } from "@nestjs/common";
import {
  RegisterMssqlInstanceCommand,
  UpdateMssqlInstanceCommand,
  DeregisterMssqlInstanceCommand,
  TestMssqlConnectionCommand,
  CreateMonitoringRuleCommand,
  UpdateMonitoringRuleCommand,
  DeleteMonitoringRuleCommand,
} from "../commands/index";
import {
  GetMssqlInstanceQuery,
  ListMssqlInstancesQuery,
  GetMssqlInstanceMetricsQuery,
  GetMssqlInstanceMetricsSummaryQuery,
  ListMssqlQueryStatsQuery,
  GetMssqlQueryDetailQuery,
  GetMssqlWaitStatsQuery,
  GetMssqlWaitStatsTrendQuery,
  GetMssqlInstanceStatsQuery,
  ListMonitoringRulesQuery,
} from "../queries/index";
import { TypeormMssqlInstanceRepository } from "../../infrastructure/persistence/repositories/MssqlInstanceRepository";
import { TypeormMonitoringRuleRepository } from "../../infrastructure/persistence/repositories/MonitoringRuleRepository";
import { MssqlMetricsCHRepository } from "../../infrastructure/persistence/repositories/MssqlMetricsCH.repository";
import { MssqlQueryCHRepository } from "../../infrastructure/persistence/repositories/MssqlQueryCH.repository";
import { MssqlWaitCHRepository } from "../../infrastructure/persistence/repositories/MssqlWaitCH.repository";
import { MssqlInstanceEntity, AuthType, InstanceStatus } from "../../domain/entities/mssql-instance.entity";
import { MssqlMonitoringRuleEntity, RuleOperator, RuleSeverity } from "../../domain/entities/mssql-monitoring-rule.entity";
import { MetricsCache, getModuleCache } from "../../../shared/MetricsCache";

// ---------------------------------------------------------------------------
// Command Handlers
// ---------------------------------------------------------------------------

@CommandHandler(RegisterMssqlInstanceCommand)
@Injectable()
export class RegisterMssqlInstanceHandler implements ICommandHandler<RegisterMssqlInstanceCommand> {
  constructor(private readonly instanceRepo: TypeormMssqlInstanceRepository) {}

  async execute(cmd: RegisterMssqlInstanceCommand) {
    const existing = await this.instanceRepo.findByHostPortInstance(
      cmd.organizationId, cmd.host, cmd.port, cmd.instanceName,
    );
    if (existing) {
      throw new Error(`MSSQL instance already exists: ${cmd.host}:${cmd.port}${cmd.instanceName ? `\\${cmd.instanceName}` : ""}`);
    }

    const instance = new MssqlInstanceEntity();
    instance.name = cmd.name;
    instance.host = cmd.host;
    instance.port = cmd.port;
    instance.instanceName = cmd.instanceName || null;
    instance.authType = (cmd.authType as AuthType) || AuthType.SQL_SERVER;
    instance.username = cmd.username;
    instance.encryptedPassword = cmd.password || null;
    instance.domain = cmd.domain || null;
    instance.databaseName = cmd.databaseName || "master";
    instance.encrypt = cmd.encrypt !== false;
    instance.trustServerCertificate = cmd.trustServerCertificate || false;
    instance.organizationId = cmd.organizationId;
    instance.tags = cmd.tags || {};
    instance.collectionIntervalSeconds = cmd.collectionIntervalSeconds || 10;
    instance.queryAnalyticsEnabled = cmd.queryAnalyticsEnabled !== false;
    instance.indexMonitoringEnabled = cmd.indexMonitoringEnabled !== false;
    instance.agMonitoringEnabled = cmd.agMonitoringEnabled !== false;
    instance.includeDatabases = cmd.includeDatabases || null;
    instance.excludeDatabases = cmd.excludeDatabases || null;

    return this.instanceRepo.save(instance);
  }
}

@CommandHandler(UpdateMssqlInstanceCommand)
@Injectable()
export class UpdateMssqlInstanceHandler implements ICommandHandler<UpdateMssqlInstanceCommand> {
  constructor(private readonly instanceRepo: TypeormMssqlInstanceRepository) {}

  async execute(cmd: UpdateMssqlInstanceCommand) {
    const instance = await this.instanceRepo.findById(cmd.id, cmd.organizationId);
    if (!instance) throw new Error(`MSSQL instance not found: ${cmd.id}`);

    if (cmd.name !== undefined) instance.name = cmd.name;
    if (cmd.displayName !== undefined) instance.displayName = cmd.displayName;
    if (cmd.host !== undefined) instance.host = cmd.host;
    if (cmd.port !== undefined) instance.port = cmd.port;
    if (cmd.instanceName !== undefined) instance.instanceName = cmd.instanceName;
    if (cmd.authType !== undefined) instance.authType = cmd.authType as AuthType;
    if (cmd.username !== undefined) instance.username = cmd.username;
    if (cmd.password !== undefined) instance.encryptedPassword = cmd.password;
    if (cmd.domain !== undefined) instance.domain = cmd.domain;
    if (cmd.databaseName !== undefined) instance.databaseName = cmd.databaseName;
    if (cmd.encrypt !== undefined) instance.encrypt = cmd.encrypt;
    if (cmd.trustServerCertificate !== undefined) instance.trustServerCertificate = cmd.trustServerCertificate;
    if (cmd.tags !== undefined) instance.tags = cmd.tags;
    if (cmd.collectionIntervalSeconds !== undefined) instance.collectionIntervalSeconds = cmd.collectionIntervalSeconds;
    if (cmd.queryAnalyticsEnabled !== undefined) instance.queryAnalyticsEnabled = cmd.queryAnalyticsEnabled;
    if (cmd.indexMonitoringEnabled !== undefined) instance.indexMonitoringEnabled = cmd.indexMonitoringEnabled;
    if (cmd.agMonitoringEnabled !== undefined) instance.agMonitoringEnabled = cmd.agMonitoringEnabled;
    if (cmd.includeDatabases !== undefined) instance.includeDatabases = cmd.includeDatabases;
    if (cmd.excludeDatabases !== undefined) instance.excludeDatabases = cmd.excludeDatabases;

    return this.instanceRepo.save(instance);
  }
}

@CommandHandler(DeregisterMssqlInstanceCommand)
@Injectable()
export class DeregisterMssqlInstanceHandler implements ICommandHandler<DeregisterMssqlInstanceCommand> {
  constructor(private readonly instanceRepo: TypeormMssqlInstanceRepository) {}

  async execute(cmd: DeregisterMssqlInstanceCommand) {
    const deleted = await this.instanceRepo.softDelete(cmd.id, cmd.organizationId);
    if (!deleted) throw new Error(`MSSQL instance not found: ${cmd.id}`);
    return { id: cmd.id, deleted: true };
  }
}

@CommandHandler(TestMssqlConnectionCommand)
@Injectable()
export class TestMssqlConnectionHandler implements ICommandHandler<TestMssqlConnectionCommand> {
  constructor(private readonly instanceRepo: TypeormMssqlInstanceRepository) {}

  async execute(cmd: TestMssqlConnectionCommand) {
    const instance = await this.instanceRepo.findById(cmd.id, cmd.organizationId);
    if (!instance) throw new Error(`MSSQL instance not found: ${cmd.id}`);

    return {
      success: true,
      host: instance.host,
      port: instance.port,
      message: "Connection test simulated (actual connectivity requires agent-side execution)",
      edition: instance.edition,
      productVersion: instance.productVersion,
    };
  }
}

@CommandHandler(CreateMonitoringRuleCommand)
@Injectable()
export class CreateMonitoringRuleHandler implements ICommandHandler<CreateMonitoringRuleCommand> {
  constructor(
    private readonly instanceRepo: TypeormMssqlInstanceRepository,
    private readonly ruleRepo: TypeormMonitoringRuleRepository,
  ) {}

  async execute(cmd: CreateMonitoringRuleCommand) {
    const instance = await this.instanceRepo.findById(cmd.instanceId, cmd.organizationId);
    if (!instance) throw new Error(`MSSQL instance not found: ${cmd.instanceId}`);

    const rule = new MssqlMonitoringRuleEntity();
    rule.instanceId = cmd.instanceId;
    rule.metricName = cmd.metricName;
    rule.operator = cmd.operator as RuleOperator;
    rule.threshold = cmd.threshold;
    rule.durationSeconds = cmd.durationSeconds || 60;
    rule.severity = (cmd.severity as RuleSeverity) || RuleSeverity.WARNING;
    rule.enabled = cmd.enabled !== false;
    rule.notificationChannelIds = cmd.notificationChannelIds || [];
    rule.cooldownSeconds = cmd.cooldownSeconds || 300;
    rule.organizationId = cmd.organizationId;

    return this.ruleRepo.save(rule);
  }
}

@CommandHandler(UpdateMonitoringRuleCommand)
@Injectable()
export class UpdateMonitoringRuleHandler implements ICommandHandler<UpdateMonitoringRuleCommand> {
  constructor(private readonly ruleRepo: TypeormMonitoringRuleRepository) {}

  async execute(cmd: UpdateMonitoringRuleCommand) {
    const rule = await this.ruleRepo.findById(cmd.id, cmd.organizationId);
    if (!rule) throw new Error(`Monitoring rule not found: ${cmd.id}`);

    if (cmd.metricName !== undefined) rule.metricName = cmd.metricName;
    if (cmd.operator !== undefined) rule.operator = cmd.operator as RuleOperator;
    if (cmd.threshold !== undefined) rule.threshold = cmd.threshold;
    if (cmd.durationSeconds !== undefined) rule.durationSeconds = cmd.durationSeconds;
    if (cmd.severity !== undefined) rule.severity = cmd.severity as RuleSeverity;
    if (cmd.enabled !== undefined) rule.enabled = cmd.enabled;
    if (cmd.notificationChannelIds !== undefined) rule.notificationChannelIds = cmd.notificationChannelIds;
    if (cmd.cooldownSeconds !== undefined) rule.cooldownSeconds = cmd.cooldownSeconds;

    return this.ruleRepo.save(rule);
  }
}

@CommandHandler(DeleteMonitoringRuleCommand)
@Injectable()
export class DeleteMonitoringRuleHandler implements ICommandHandler<DeleteMonitoringRuleCommand> {
  constructor(private readonly ruleRepo: TypeormMonitoringRuleRepository) {}

  async execute(cmd: DeleteMonitoringRuleCommand) {
    const deleted = await this.ruleRepo.delete(cmd.id, cmd.organizationId);
    if (!deleted) throw new Error(`Monitoring rule not found: ${cmd.id}`);
    return { id: cmd.id, deleted: true };
  }
}

// ---------------------------------------------------------------------------
// Query Handlers
// ---------------------------------------------------------------------------

export interface TimeSeriesResponse {
  instanceId: string;
  from: string;
  to: string;
  step: number;
  table: string;
  series: any[];
}

@QueryHandler(GetMssqlInstanceQuery)
@Injectable()
export class GetMssqlInstanceHandler implements IQueryHandler<GetMssqlInstanceQuery> {
  constructor(private readonly instanceRepo: TypeormMssqlInstanceRepository) {}

  async execute(query: GetMssqlInstanceQuery) {
    return this.instanceRepo.findById(query.instanceId, query.organizationId);
  }
}

@QueryHandler(ListMssqlInstancesQuery)
@Injectable()
export class ListMssqlInstancesHandler implements IQueryHandler<ListMssqlInstancesQuery> {
  constructor(private readonly instanceRepo: TypeormMssqlInstanceRepository) {}

  async execute(query: ListMssqlInstancesQuery) {
    const result = await this.instanceRepo.findAll(query.organizationId, {
      status: query.status,
      edition: query.edition,
      search: query.search,
      page: query.page,
      pageSize: query.pageSize,
      sortBy: query.sortBy,
      sortOrder: query.sortOrder,
    });
    return {
      data: result.instances,
      total: result.total,
      page: query.page || 1,
      limit: query.pageSize || 20,
      totalPages: Math.ceil(result.total / (query.pageSize || 20)),
    };
  }
}

@QueryHandler(GetMssqlInstanceMetricsQuery)
@Injectable()
export class GetMssqlInstanceMetricsHandler implements IQueryHandler<GetMssqlInstanceMetricsQuery> {
  private readonly cache = getModuleCache('db-mssql');

  constructor(private readonly metricsRepo: MssqlMetricsCHRepository) {}

  async execute(query: GetMssqlInstanceMetricsQuery): Promise<TimeSeriesResponse> {
    const { instanceId, organizationId, metricNames, from, to, step } = query;

    const cacheKey = MetricsCache.buildKey({
      organizationId,
      i: instanceId, m: metricNames, f: from?.getTime(), t: to?.getTime(), s: step,
    });
    const cached = this.cache.get<TimeSeriesResponse>(cacheKey);
    if (cached) return cached;

    let table: string;
    if (step < 300) table = "db_mssql_metrics";
    else if (step < 3600) table = "db_mssql_metrics_1m";
    else if (step < 86400) table = "db_mssql_metrics_1h";
    else table = "db_mssql_metrics_1d";

    const series = await this.metricsRepo.queryMetrics({
      instanceId, organizationId, metricNames, from, to, table,
    });

    const result = { instanceId, from: from.toISOString(), to: to.toISOString(), step, table, series };
    this.cache.set(cacheKey, result);
    return result;
  }
}

@QueryHandler(GetMssqlInstanceMetricsSummaryQuery)
@Injectable()
export class GetMssqlInstanceMetricsSummaryHandler implements IQueryHandler<GetMssqlInstanceMetricsSummaryQuery> {
  constructor(
    private readonly instanceRepo: TypeormMssqlInstanceRepository,
    private readonly metricsRepo: MssqlMetricsCHRepository,
  ) {}

  async execute(query: GetMssqlInstanceMetricsSummaryQuery) {
    const instance = await this.instanceRepo.findById(query.instanceId, query.organizationId);
    if (!instance) return null;

    const keyMetrics = [
      "db.mssql.batch_requests_per_sec",
      "db.mssql.page_life_expectancy",
      "db.mssql.buffer_cache_hit_ratio",
      "db.mssql.user_connections",
      "db.mssql.deadlocks_per_sec",
      "db.mssql.sql_compilations_per_sec",
    ];

    const latest = await this.metricsRepo.getLatestMetrics(
      query.instanceId, query.organizationId, keyMetrics,
    );

    return { ...instance, latestMetrics: latest };
  }
}

@QueryHandler(ListMssqlQueryStatsQuery)
@Injectable()
export class ListMssqlQueryStatsHandler implements IQueryHandler<ListMssqlQueryStatsQuery> {
  constructor(private readonly queryRepo: MssqlQueryCHRepository) {}

  async execute(query: ListMssqlQueryStatsQuery) {
    const stats = await this.queryRepo.listQueryStats({
      instanceId: query.instanceId,
      organizationId: query.organizationId,
      from: query.from,
      to: query.to,
      sort: query.sort || "total_worker_time",
      database: query.database,
      limit: query.pageSize || 50,
    });
    return {
      data: stats,
      total: stats.length,
      page: query.page || 1,
      limit: query.pageSize || 50,
    };
  }
}

@QueryHandler(GetMssqlQueryDetailQuery)
@Injectable()
export class GetMssqlQueryDetailHandler implements IQueryHandler<GetMssqlQueryDetailQuery> {
  constructor(private readonly queryRepo: MssqlQueryCHRepository) {}

  async execute(query: GetMssqlQueryDetailQuery) {
    return this.queryRepo.getQueryDetail({
      instanceId: query.instanceId,
      organizationId: query.organizationId,
      queryHash: query.queryHash,
      from: query.from,
      to: query.to,
    });
  }
}

@QueryHandler(GetMssqlWaitStatsQuery)
@Injectable()
export class GetMssqlWaitStatsHandler implements IQueryHandler<GetMssqlWaitStatsQuery> {
  constructor(private readonly waitRepo: MssqlWaitCHRepository) {}

  async execute(query: GetMssqlWaitStatsQuery) {
    const [stats, byCategory] = await Promise.all([
      this.waitRepo.getWaitStats({
        instanceId: query.instanceId,
        organizationId: query.organizationId,
        from: query.from,
        to: query.to,
        categories: query.categories,
      }),
      this.waitRepo.getWaitStatsByCategory({
        instanceId: query.instanceId,
        organizationId: query.organizationId,
        from: query.from,
        to: query.to,
      }),
    ]);
    return { stats, byCategory };
  }
}

@QueryHandler(GetMssqlWaitStatsTrendQuery)
@Injectable()
export class GetMssqlWaitStatsTrendHandler implements IQueryHandler<GetMssqlWaitStatsTrendQuery> {
  constructor(private readonly waitRepo: MssqlWaitCHRepository) {}

  async execute(query: GetMssqlWaitStatsTrendQuery) {
    return this.waitRepo.getWaitStatsTrend({
      instanceId: query.instanceId,
      organizationId: query.organizationId,
      from: query.from,
      to: query.to,
      categories: query.categories,
    });
  }
}

@QueryHandler(GetMssqlInstanceStatsQuery)
@Injectable()
export class GetMssqlInstanceStatsHandler implements IQueryHandler<GetMssqlInstanceStatsQuery> {
  constructor(private readonly instanceRepo: TypeormMssqlInstanceRepository) {}

  async execute(query: GetMssqlInstanceStatsQuery) {
    const statusCounts = await this.instanceRepo.countByStatus(query.organizationId);
    const { total } = await this.instanceRepo.findAll(query.organizationId, { pageSize: 1 });

    return {
      totalInstances: total,
      onlineInstances: statusCounts["online"] || 0,
      offlineInstances: statusCounts["offline"] || 0,
      degradedInstances: statusCounts["degraded"] || 0,
      unknownInstances: statusCounts["unknown"] || 0,
    };
  }
}

@QueryHandler(ListMonitoringRulesQuery)
@Injectable()
export class ListMonitoringRulesHandler implements IQueryHandler<ListMonitoringRulesQuery> {
  constructor(private readonly ruleRepo: TypeormMonitoringRuleRepository) {}

  async execute(query: ListMonitoringRulesQuery) {
    return this.ruleRepo.findByInstanceId(query.instanceId, query.organizationId);
  }
}
