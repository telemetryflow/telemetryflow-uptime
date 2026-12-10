/**
 * CacheInventoryItem — read-model aggregate
 *
 * Represents a unified view of a single cache instance sourced from any of the
 * three cache sub-modules (Redis, Memcache, Valkey). This aggregate is
 * read-only: no state mutations or domain events. It is populated exclusively
 * by the CacheInventoryService, which merges the three concrete repositories.
 */
export type CacheType = 'redis' | 'memcache' | 'valkey';

export type CacheStatus = 'unknown' | 'healthy' | 'degraded' | 'unreachable';

export class CacheInventoryItem {
  readonly id: string;
  readonly name: string;
  readonly type: CacheType;
  readonly host: string;
  readonly port: number;
  readonly status: CacheStatus;
  readonly lastSeenAt?: Date;
  readonly metadata?: Record<string, unknown>;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly organizationId: string;

  private constructor(props: {
    id: string;
    name: string;
    type: CacheType;
    host: string;
    port: number;
    status: CacheStatus;
    lastSeenAt?: Date;
    metadata?: Record<string, unknown>;
    createdAt: Date;
    updatedAt: Date;
    organizationId: string;
  }) {
    this.id = props.id;
    this.name = props.name;
    this.type = props.type;
    this.host = props.host;
    this.port = props.port;
    this.status = props.status;
    this.lastSeenAt = props.lastSeenAt;
    this.metadata = props.metadata;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
    this.organizationId = props.organizationId;
  }

  /**
   * Construct a CacheInventoryItem from raw repository data.
   * The type discriminator is provided by the caller (inventory service)
   * since each sub-module's aggregate has a separate class hierarchy.
   */
  static from(props: {
    id: string;
    name: string;
    type: CacheType;
    host: string;
    port: number;
    status?: string;
    lastSeenAt?: Date;
    metadata?: Record<string, unknown>;
    createdAt: Date;
    updatedAt: Date;
    organizationId: string;
  }): CacheInventoryItem {
    return new CacheInventoryItem({
      id: props.id,
      name: props.name,
      type: props.type,
      host: props.host,
      port: props.port,
      status: (props.status ?? 'unknown') as CacheStatus,
      lastSeenAt: props.lastSeenAt,
      metadata: props.metadata,
      createdAt: props.createdAt,
      updatedAt: props.updatedAt,
      organizationId: props.organizationId,
    });
  }

  // ---------------------------------------------------------------------------
  // Query helpers
  // ---------------------------------------------------------------------------

  isHealthy(): boolean {
    return this.status === 'healthy';
  }

  isStale(thresholdMs: number): boolean {
    if (!this.lastSeenAt) return true;
    return Date.now() - this.lastSeenAt.getTime() > thresholdMs;
  }
}
