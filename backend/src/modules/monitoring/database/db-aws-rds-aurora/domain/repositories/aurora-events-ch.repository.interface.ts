export interface AuroraClusterEvent {
  timestamp: string;
  organizationId: string;
  clusterId: string;
  clusterIdentifier: string;
  eventType: string;
  message: string;
  source?: string;
  metadata?: Record<string, unknown>;
}

export const AURORA_EVENTS_CH_REPOSITORY = Symbol(
  "AURORA_EVENTS_CH_REPOSITORY",
);

/**
 * Repository interface for Aurora cluster lifecycle events stored in ClickHouse.
 */
export interface IAuroraEventsCHRepository {
  /**
   * Insert a batch of cluster event records into ClickHouse.
   */
  insertBatch(events: AuroraClusterEvent[]): Promise<void>;

  /**
   * Query events for a specific cluster over a time range.
   */
  getEvents(params: {
    clusterId: string;
    organizationId: string;
    startTime: Date;
    endTime: Date;
    eventTypes?: string[];
    limit?: number;
  }): Promise<AuroraClusterEvent[]>;

  /**
   * Get recent events across all clusters in an organization.
   */
  getRecentEvents(params: {
    organizationId: string;
    limit?: number;
    eventTypes?: string[];
  }): Promise<AuroraClusterEvent[]>;

  /**
   * Count events by type for a given cluster over a time range.
   */
  countByEventType(params: {
    clusterId: string;
    organizationId: string;
    startTime: Date;
    endTime: Date;
  }): Promise<Array<{ eventType: string; count: number }>>;
}
