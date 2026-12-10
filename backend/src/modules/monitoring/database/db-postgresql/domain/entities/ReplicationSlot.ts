/**
 * ReplicationSlot Domain Entity
 *
 * Represents a PostgreSQL replication slot and its lag metrics.
 */

export interface ReplicationSlotProps {
  instanceId: string;
  slotName: string;
  slotType: 'physical' | 'logical';
  active: boolean;
  restartLsn: string;
  lagBytes: number;
  lagSeconds: number;
  timestamp: Date;
}

export class ReplicationSlot {
  readonly instanceId: string;
  readonly slotName: string;
  readonly slotType: 'physical' | 'logical';
  readonly active: boolean;
  readonly restartLsn: string;
  readonly lagBytes: number;
  readonly lagSeconds: number;
  readonly timestamp: Date;

  constructor(props: ReplicationSlotProps) {
    this.instanceId = props.instanceId;
    this.slotName = props.slotName;
    this.slotType = props.slotType;
    this.active = props.active;
    this.restartLsn = props.restartLsn;
    this.lagBytes = props.lagBytes;
    this.lagSeconds = props.lagSeconds;
    this.timestamp = props.timestamp;
  }

  /**
   * Whether the replication lag exceeds the given threshold in seconds.
   */
  isLagCritical(thresholdSeconds = 30): boolean {
    return this.lagSeconds > thresholdSeconds;
  }

  /**
   * Whether an inactive slot is holding WAL (risk of disk fill).
   */
  isOrphaned(): boolean {
    return !this.active;
  }

  /**
   * Human-readable lag size.
   */
  get lagReadable(): string {
    if (this.lagBytes < 1024) return `${this.lagBytes} B`;
    if (this.lagBytes < 1024 * 1024) return `${(this.lagBytes / 1024).toFixed(1)} KB`;
    if (this.lagBytes < 1024 * 1024 * 1024) return `${(this.lagBytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${(this.lagBytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }
}
