import { v4 as uuidv4 } from 'uuid';

export interface DynamoDBTableProps {
  id: string;
  name: string;
  displayName?: string;
  instanceId: string;
  region: string;
  tableArn?: string;
  tableStatus: string;
  billingMode: string;
  tableClass: string;
  itemCount: number;
  sizeBytes: number;
  keySchema: Record<string, unknown>[];
  attributeDefinitions: Record<string, unknown>[];
  gsiConfig: Record<string, unknown>[];
  lsiConfig: Record<string, unknown>[];
  replicaRegions: Record<string, unknown>[];
  autoScalingConfig: Record<string, unknown>;
  streamEnabled: boolean;
  streamArn?: string;
  streamViewType?: string;
  sseEnabled: boolean;
  pointInTimeRecovery: boolean;
  ttlEnabled: boolean;
  ttlAttribute?: string;
  tags: Record<string, string>;
  provider: string;
  organizationId: string;
  workspaceId?: string;
  tenantId?: string;
  lastSeenAt?: Date;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;
}

export class DynamoDBTable {
  private domainEvents: unknown[] = [];

  readonly id: string;
  readonly organizationId: string;
  readonly workspaceId?: string;
  readonly tenantId?: string;
  readonly instanceId: string;

  name: string;
  displayName?: string;
  region: string;
  tableArn?: string;
  tableStatus: string;
  billingMode: string;
  tableClass: string;
  itemCount: number;
  sizeBytes: number;
  keySchema: Record<string, unknown>[];
  attributeDefinitions: Record<string, unknown>[];
  gsiConfig: Record<string, unknown>[];
  lsiConfig: Record<string, unknown>[];
  replicaRegions: Record<string, unknown>[];
  autoScalingConfig: Record<string, unknown>;
  streamEnabled: boolean;
  streamArn?: string;
  streamViewType?: string;
  sseEnabled: boolean;
  pointInTimeRecovery: boolean;
  ttlEnabled: boolean;
  ttlAttribute?: string;
  tags: Record<string, string>;
  provider: string;
  lastSeenAt?: Date;
  metadata?: Record<string, unknown>;
  readonly createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date;

  private constructor(props: DynamoDBTableProps) {
    Object.assign(this, props);
  }

  static register(params: Omit<DynamoDBTableProps, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'domainEvents'>): DynamoDBTable {
    const table = new DynamoDBTable({
      ...params,
      id: uuidv4(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    table.addDomainEvent({
      eventName: 'DynamoDBTableRegistered',
      tableId: table.id,
      organizationId: table.organizationId,
      name: table.name,
      region: table.region,
    });
    return table;
  }

  static reconstitute(props: DynamoDBTableProps): DynamoDBTable {
    return new DynamoDBTable(props);
  }

  updateFromAws(data: Partial<DynamoDBTableProps>): void {
    if (data.tableStatus !== undefined) this.tableStatus = data.tableStatus;
    if (data.billingMode !== undefined) this.billingMode = data.billingMode;
    if (data.tableClass !== undefined) this.tableClass = data.tableClass;
    if (data.itemCount !== undefined) this.itemCount = data.itemCount;
    if (data.sizeBytes !== undefined) this.sizeBytes = data.sizeBytes;
    if (data.keySchema !== undefined) this.keySchema = data.keySchema;
    if (data.attributeDefinitions !== undefined) this.attributeDefinitions = data.attributeDefinitions;
    if (data.gsiConfig !== undefined) this.gsiConfig = data.gsiConfig;
    if (data.lsiConfig !== undefined) this.lsiConfig = data.lsiConfig;
    if (data.replicaRegions !== undefined) this.replicaRegions = data.replicaRegions;
    if (data.autoScalingConfig !== undefined) this.autoScalingConfig = data.autoScalingConfig;
    if (data.streamEnabled !== undefined) this.streamEnabled = data.streamEnabled;
    if (data.streamArn !== undefined) this.streamArn = data.streamArn;
    if (data.streamViewType !== undefined) this.streamViewType = data.streamViewType;
    if (data.sseEnabled !== undefined) this.sseEnabled = data.sseEnabled;
    if (data.pointInTimeRecovery !== undefined) this.pointInTimeRecovery = data.pointInTimeRecovery;
    if (data.ttlEnabled !== undefined) this.ttlEnabled = data.ttlEnabled;
    if (data.ttlAttribute !== undefined) this.ttlAttribute = data.ttlAttribute;
    if (data.tags !== undefined) this.tags = data.tags;
    this.lastSeenAt = new Date();
    this.updatedAt = new Date();
  }

  get isGlobalTable(): boolean {
    return this.replicaRegions.length > 0;
  }

  get hasGSI(): boolean {
    return this.gsiConfig.length > 0;
  }

  get hasStream(): boolean {
    return this.streamEnabled;
  }

  get isProvisioned(): boolean {
    return this.billingMode === 'PROVISIONED';
  }

  get sizeReadable(): string {
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let size = this.sizeBytes;
    let unitIdx = 0;
    while (size >= 1024 && unitIdx < units.length - 1) {
      size /= 1024;
      unitIdx++;
    }
    return `${size.toFixed(1)} ${units[unitIdx]}`;
  }

  isDeregistered(): boolean {
    return this.deletedAt !== undefined;
  }

  private addDomainEvent(event: unknown): void {
    this.domainEvents.push(event);
  }

  getDomainEvents(): unknown[] {
    return [...this.domainEvents];
  }

  clearDomainEvents(): void {
    this.domainEvents = [];
  }
}
