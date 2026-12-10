import { DynamoDBAlertRule } from '../entities/DynamoDBAlertRule';

export const DYNAMODB_ALERT_RULE_REPOSITORY = Symbol('DYNAMODB_ALERT_RULE_REPOSITORY');

export interface IDynamoDBAlertRuleRepository {
  findById(id: string, organizationId: string): Promise<DynamoDBAlertRule | null>;
  findByTable(tableId: string, organizationId: string): Promise<DynamoDBAlertRule[]>;
  findActiveRules(organizationId: string): Promise<DynamoDBAlertRule[]>;
  save(rule: DynamoDBAlertRule): Promise<DynamoDBAlertRule>;
  delete(id: string): Promise<void>;
}
