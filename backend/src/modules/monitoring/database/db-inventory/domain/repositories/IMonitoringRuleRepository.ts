import { MonitoringRule } from '../entities/MonitoringRule';

export interface RulePagination {
  page: number;
  limit: number;
}

export interface RuleListResult {
  rules: MonitoringRule[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface IMonitoringRuleRepository {
  findById(id: string): Promise<MonitoringRule | null>;
  findByInstance(instanceId: string): Promise<MonitoringRule[]>;
  findEnabledByOrganization(organizationId: string): Promise<MonitoringRule[]>;
  findAll(organizationId: string, pagination: RulePagination, instanceId?: string): Promise<RuleListResult>;
  save(rule: MonitoringRule): Promise<void>;
  softDelete(id: string): Promise<void>;
}

export const MONITORING_RULE_REPOSITORY = 'IMonitoringRuleRepository';
