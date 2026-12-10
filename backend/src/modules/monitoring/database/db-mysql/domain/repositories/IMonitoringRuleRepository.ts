import { MonitoringRule } from '../entities/MonitoringRule';

export interface IMonitoringRuleRepository {
  findById(id: string): Promise<MonitoringRule | null>;
  findByInstanceId(instanceId: string): Promise<MonitoringRule[]>;
  findActiveByOrganization(organizationId: string): Promise<MonitoringRule[]>;
  findAllActive(): Promise<MonitoringRule[]>;
  save(rule: MonitoringRule): Promise<MonitoringRule>;
  delete(id: string): Promise<void>;
}
