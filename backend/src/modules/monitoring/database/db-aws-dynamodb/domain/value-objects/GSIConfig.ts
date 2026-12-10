export interface GSIConfigProps {
  indexName: string;
  keySchema: Record<string, unknown>[];
  projectionType: 'ALL' | 'KEYS_ONLY' | 'INCLUDE';
  throughput?: { readCapacityUnits: number; writeCapacityUnits: number };
  status: 'CREATING' | 'UPDATING' | 'DELETING' | 'ACTIVE';
  itemCount: number;
  sizeBytes: number;
}

export class GSIConfig {
  readonly indexName: string;
  readonly keySchema: Record<string, unknown>[];
  readonly projectionType: 'ALL' | 'KEYS_ONLY' | 'INCLUDE';
  readonly throughput?: { readCapacityUnits: number; writeCapacityUnits: number };
  readonly status: 'CREATING' | 'UPDATING' | 'DELETING' | 'ACTIVE';
  readonly itemCount: number;
  readonly sizeBytes: number;

  constructor(props: GSIConfigProps) {
    Object.assign(this, props);
  }

  get isActive(): boolean {
    return this.status === 'ACTIVE';
  }

  get isCreating(): boolean {
    return this.status === 'CREATING';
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

  toObject(): GSIConfigProps {
    return {
      indexName: this.indexName,
      keySchema: this.keySchema,
      projectionType: this.projectionType,
      throughput: this.throughput,
      status: this.status,
      itemCount: this.itemCount,
      sizeBytes: this.sizeBytes,
    };
  }
}
