export const DYNAMODB_METADATA_REPOSITORY = Symbol('DYNAMODB_METADATA_REPOSITORY');

export interface DynamoDBMetadataSnapshot {
  snapshotId: string;
  timestamp: Date;
  tenantId: string;
  organizationId: string;
  workspaceId: string;
  instanceId: string;
  region: string;
  tableName: string;
  tableArn: string;
  tableStatus: string;
  billingMode: string;
  tableClass: string;
  itemCount: number;
  sizeBytes: number;
  keySchema: string;
  attributeDefinitions: string;
  gsiConfig: string;
  lsiConfig: string;
  replicaRegions: string;
  autoScalingConfig: string;
  streamEnabled: boolean;
  streamArn: string;
  streamViewType: string;
  sseEnabled: boolean;
  pointInTimeRecovery: boolean;
  ttlEnabled: boolean;
  ttlAttribute: string;
  tags: string;
  version: number;
}

export interface IDynamoDBMetadataRepository {
  insertSnapshot(snapshot: DynamoDBMetadataSnapshot): Promise<void>;
  getLatestSnapshot(tableName: string, region: string, organizationId: string): Promise<DynamoDBMetadataSnapshot | null>;
  getSnapshotDiff(tableName: string, region: string, organizationId: string): Promise<{
    current: DynamoDBMetadataSnapshot | null;
    previous: DynamoDBMetadataSnapshot | null;
  }>;
}
