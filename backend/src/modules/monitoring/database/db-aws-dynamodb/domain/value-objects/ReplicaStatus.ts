export interface ReplicaStatusProps {
  region: string;
  status: 'ACTIVE' | 'CREATING' | 'UPDATING' | 'DELETING' | 'INOPERABLE';
  replicationLatencyMs: number;
  pendingCount: number;
}

export class ReplicaStatus {
  readonly region: string;
  readonly status: 'ACTIVE' | 'CREATING' | 'UPDATING' | 'DELETING' | 'INOPERABLE';
  readonly replicationLatencyMs: number;
  readonly pendingCount: number;

  constructor(props: ReplicaStatusProps) {
    Object.assign(this, props);
  }

  get isActive(): boolean {
    return this.status === 'ACTIVE';
  }

  get isHealthy(): boolean {
    return this.status === 'ACTIVE' && this.replicationLatencyMs < 5000;
  }

  get latencyReadable(): string {
    if (this.replicationLatencyMs < 1000) return `${this.replicationLatencyMs.toFixed(0)}ms`;
    return `${(this.replicationLatencyMs / 1000).toFixed(1)}s`;
  }

  get healthColor(): 'green' | 'yellow' | 'red' {
    if (this.status !== 'ACTIVE') return 'red';
    if (this.replicationLatencyMs < 5000) return 'green';
    if (this.replicationLatencyMs < 30000) return 'yellow';
    return 'red';
  }

  toObject(): ReplicaStatusProps {
    return {
      region: this.region,
      status: this.status,
      replicationLatencyMs: this.replicationLatencyMs,
      pendingCount: this.pendingCount,
    };
  }
}
