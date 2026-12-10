import { DynamoDBTable } from '../aggregates/DynamoDBTable';

export const DYNAMODB_TABLE_REPOSITORY = Symbol('DYNAMODB_TABLE_REPOSITORY');

export interface IDynamoDBTableRepository {
  findById(id: string, organizationId: string): Promise<DynamoDBTable | null>;
  findAll(organizationId: string, filters?: {
    region?: string;
    instanceId?: string;
    billingMode?: string;
    page?: number;
    pageSize?: number;
  }): Promise<{ items: DynamoDBTable[]; total: number }>;
  findByInstanceAndName(instanceId: string, region: string, name: string): Promise<DynamoDBTable | null>;
  findByInstance(instanceId: string): Promise<DynamoDBTable[]>;
  save(table: DynamoDBTable): Promise<DynamoDBTable>;
  softDelete(id: string): Promise<void>;
}
