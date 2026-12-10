export interface RDSPostgreSQLEventInsert {
  timestamp: string;
  organization_id: string;
  workspace_id: string;
  instance_id: string;
  db_instance_identifier: string;
  event_type: string;
  message: string;
  source: string;
  severity: "info" | "warning" | "critical";
  metadata: Record<string, unknown>;
}

export interface RDSPostgreSQLEventRecord {
  timestamp: string;
  instanceId: string;
  dbInstanceIdentifier: string;
  eventType: string;
  message: string;
  source: string;
  severity: string;
  metadata: Record<string, unknown>;
}

export const RDS_POSTGRESQL_EVENTS_REPOSITORY = Symbol(
  "RDS_POSTGRESQL_EVENTS_REPOSITORY",
);

/**
 * Repository interface for RDS PostgreSQL lifecycle events stored in ClickHouse.
 */
export interface IRDSPostgreSQLEventsRepository {
  /**
   * Insert a batch of event records into ClickHouse.
   */
  insertBatch(events: RDSPostgreSQLEventInsert[]): Promise<void>;

  /**
   * Query events for a specific instance over a time range.
   */
  getEvents(params: {
    instanceId?: string;
    organizationId: string;
    startTime: Date;
    endTime: Date;
    eventTypes?: string[];
    severity?: string[];
    limit?: number;
    page?: number;
  }): Promise<{ events: RDSPostgreSQLEventRecord[]; total: number }>;

  /**
   * Get recent events across all instances in an organization.
   */
  getRecentEvents(params: {
    organizationId: string;
    limit?: number;
    eventTypes?: string[];
  }): Promise<RDSPostgreSQLEventRecord[]>;

  /**
   * Count events by type for a given instance over a time range.
   */
  countByEventType(params: {
    instanceId?: string;
    organizationId: string;
    startTime: Date;
    endTime: Date;
  }): Promise<Array<{ eventType: string; count: number }>>;
}
