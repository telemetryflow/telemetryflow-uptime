import { MssqlInstanceEntity } from "../entities/mssql-instance.entity";
import { MssqlMonitoringRuleEntity } from "../entities/mssql-monitoring-rule.entity";

export interface IMssqlInstanceRepository {
  findById(id: string, organizationId: string): Promise<MssqlInstanceEntity | null>;
  findAll(organizationId: string, options?: {
    status?: string;
    edition?: string;
    search?: string;
    page?: number;
    pageSize?: number;
    sortBy?: string;
    sortOrder?: "ASC" | "DESC";
  }): Promise<{ instances: MssqlInstanceEntity[]; total: number }>;
  findByHostPortInstance(organizationId: string, host: string, port: number, instanceName?: string): Promise<MssqlInstanceEntity | null>;
  save(instance: Partial<MssqlInstanceEntity>): Promise<MssqlInstanceEntity>;
  softDelete(id: string, organizationId: string): Promise<boolean>;
  countByStatus(organizationId: string): Promise<Record<string, number>>;
}

export interface IMonitoringRuleRepository {
  findById(id: string, organizationId: string): Promise<MssqlMonitoringRuleEntity | null>;
  findByInstanceId(instanceId: string, organizationId: string): Promise<MssqlMonitoringRuleEntity[]>;
  findActiveByOrganization(organizationId: string): Promise<MssqlMonitoringRuleEntity[]>;
  save(rule: Partial<MssqlMonitoringRuleEntity>): Promise<MssqlMonitoringRuleEntity>;
  delete(id: string, organizationId: string): Promise<boolean>;
}

export interface TimeSeriesQueryOptions {
  instanceId: string;
  organizationId: string;
  metricNames?: string[];
  from: Date;
  to: Date;
  table: string;
  step?: number;
  timezone?: string;
}

export interface IMssqlMetricsRepository {
  queryMetrics(options: TimeSeriesQueryOptions): Promise<any[]>;
  getLatestMetrics(instanceId: string, organizationId: string, metricNames: string[]): Promise<any[]>;
  getAggregateStats(instanceId: string, organizationId: string): Promise<any>;
}

export interface IMssqlQueryRepository {
  listQueryStats(options: {
    instanceId: string;
    organizationId: string;
    from: Date;
    to: Date;
    sort: string;
    database?: string;
    limit?: number;
  }): Promise<any[]>;
  getQueryDetail(options: {
    instanceId: string;
    organizationId: string;
    queryHash: string;
    from: Date;
    to: Date;
  }): Promise<any>;
  getQueryTrend(options: {
    instanceId: string;
    organizationId: string;
    queryHash: string;
    currentFrom: Date;
    currentTo: Date;
    previousFrom: Date;
    previousTo: Date;
  }): Promise<any>;
  detectRegressions(options: {
    instanceId: string;
    organizationId: string;
    threshold?: number;
  }): Promise<any[]>;
}

export interface IMssqlWaitRepository {
  getWaitStats(options: {
    instanceId: string;
    organizationId: string;
    from: Date;
    to: Date;
    categories?: string[];
  }): Promise<any[]>;
  getWaitStatsByCategory(options: {
    instanceId: string;
    organizationId: string;
    from: Date;
    to: Date;
  }): Promise<any[]>;
  getWaitStatsTrend(options: {
    instanceId: string;
    organizationId: string;
    from: Date;
    to: Date;
    categories?: string[];
  }): Promise<any[]>;
}
