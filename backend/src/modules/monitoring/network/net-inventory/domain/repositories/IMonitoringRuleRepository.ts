import { MonitoringRule } from '../entities/MonitoringRule';

export interface IMonitoringRuleRepository {
  findByDeviceId(deviceId: string): Promise<MonitoringRule[]>;
  findById(id: string): Promise<MonitoringRule | null>;
  save(rule: MonitoringRule): Promise<void>;
  delete(id: string): Promise<void>;
  deleteByDeviceId(deviceId: string): Promise<void>;
}

export const MONITORING_RULE_REPOSITORY = 'IMonitoringRuleRepository';
