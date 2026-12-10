import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import {
  IRDSPostgreSQLEventsRepository,
  RDSPostgreSQLEventInsert,
  RDSPostgreSQLEventRecord,
} from "../../../domain/repositories/rds-postgresql-events.repository.interface";

@Injectable()
export class RdsPostgresqlEventsClickHouseRepository
  implements IRDSPostgreSQLEventsRepository
{
  private readonly logger = new Logger(
    RdsPostgresqlEventsClickHouseRepository.name,
  );

  private readonly BASE_TABLE = "db_rds_pg_events";

  constructor(private readonly clickhouse: ClickHouseService) {}

  private q(table: string): string {
    return this.clickhouse.qualifyTable(table);
  }

  async insertBatch(events: RDSPostgreSQLEventInsert[]): Promise<void> {
    if (events.length === 0) return;

    try {
      await this.clickhouse.getClient().insert({
        table: this.q(this.BASE_TABLE),
        values: events,
        format: "JSONEachRow",
      });
    } catch (error) {
      this.logger.error(
        `Failed to insert RDS PostgreSQL events: ${error instanceof Error ? error.message : String(error)}`,
      );
      throw error;
    }
  }

  async getEvents(params: {
    instanceId?: string;
    organizationId: string;
    startTime: Date;
    endTime: Date;
    eventTypes?: string[];
    severity?: string[];
    limit?: number;
    page?: number;
  }): Promise<{ events: RDSPostgreSQLEventRecord[]; total: number }> {
    const {
      instanceId,
      organizationId,
      startTime,
      endTime,
      eventTypes,
      severity,
      limit,
      page,
    } = params;

    const conditions = [
      `organization_id = {organizationId:String}`,
      `timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)`,
      `timestamp <= parseDateTime64BestEffort({toTime:String}, 3)`,
    ];

    if (instanceId) {
      conditions.push(`instance_id = {instanceId:String}`);
    }
    if (eventTypes && eventTypes.length > 0) {
      conditions.push(`event_type IN {eventTypes:Array(String)}`);
    }
    if (severity && severity.length > 0) {
      conditions.push(`severity IN {severity:Array(String)}`);
    }

    // Count query
    const countQuery = `
      SELECT count() AS total
      FROM ${this.q(this.BASE_TABLE)}
      WHERE ${conditions.join(" AND ")}
    `;

    const queryParams: Record<string, unknown> = {
      organizationId,
      fromTime: startTime.toISOString(),
      toTime: endTime.toISOString(),
    };

    if (instanceId) queryParams.instanceId = instanceId;
    if (eventTypes) queryParams.eventTypes = eventTypes;
    if (severity) queryParams.severity = severity;

    const countResult = await this.clickhouse.getClient().query({
      query: countQuery,
      query_params: queryParams,
      format: "JSONEachRow",
    });
    const countRows = (await countResult.json()) as Array<{ total: string }>;
    const total = Number(countRows[0]?.total ?? 0);

    // Data query with pagination
    const p = page ?? 1;
    const l = limit ?? 20;
    const offset = (p - 1) * l;

    const dataQuery = `
      SELECT
        timestamp,
        instance_id AS instanceId,
        db_instance_identifier AS dbInstanceIdentifier,
        event_type AS eventType,
        message,
        source,
        severity,
        metadata
      FROM ${this.q(this.BASE_TABLE)}
      WHERE ${conditions.join(" AND ")}
      ORDER BY timestamp DESC
      LIMIT {limit:UInt32}
      OFFSET {offset:UInt32}
    `;

    const dataResult = await this.clickhouse.getClient().query({
      query: dataQuery,
      query_params: { ...queryParams, limit: l, offset },
      format: "JSONEachRow",
    });

    const rows = (await dataResult.json()) as Array<Record<string, string | number>>;
    const events = rows.map((r) => ({
      timestamp: String(r.timestamp),
      instanceId: String(r.instanceId),
      dbInstanceIdentifier: String(r.dbInstanceIdentifier),
      eventType: String(r.eventType),
      message: String(r.message),
      source: String(r.source),
      severity: String(r.severity),
      metadata:
        typeof r.metadata === "object" && r.metadata !== null
          ? (r.metadata as Record<string, unknown>)
          : {},
    }));

    return { events, total };
  }

  async getRecentEvents(params: {
    organizationId: string;
    limit?: number;
    eventTypes?: string[];
  }): Promise<RDSPostgreSQLEventRecord[]> {
    const { organizationId, limit, eventTypes } = params;

    const conditions = [`organization_id = {organizationId:String}`];

    if (eventTypes && eventTypes.length > 0) {
      conditions.push(`event_type IN {eventTypes:Array(String)}`);
    }

    const query = `
      SELECT
        timestamp,
        instance_id AS instanceId,
        db_instance_identifier AS dbInstanceIdentifier,
        event_type AS eventType,
        message,
        source,
        severity,
        metadata
      FROM ${this.q(this.BASE_TABLE)}
      WHERE ${conditions.join(" AND ")}
      ORDER BY timestamp DESC
      LIMIT {limit:UInt32}
    `;

    const queryParams: Record<string, unknown> = {
      organizationId,
      limit: limit ?? 50,
    };

    if (eventTypes) queryParams.eventTypes = eventTypes;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: queryParams,
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as Array<Record<string, string | number>>;
    return rows.map((r) => ({
      timestamp: String(r.timestamp),
      instanceId: String(r.instanceId),
      dbInstanceIdentifier: String(r.dbInstanceIdentifier),
      eventType: String(r.eventType),
      message: String(r.message),
      source: String(r.source),
      severity: String(r.severity),
      metadata:
        typeof r.metadata === "object" && r.metadata !== null
          ? (r.metadata as Record<string, unknown>)
          : {},
    }));
  }

  async countByEventType(params: {
    instanceId?: string;
    organizationId: string;
    startTime: Date;
    endTime: Date;
  }): Promise<Array<{ eventType: string; count: number }>> {
    const { instanceId, organizationId, startTime, endTime } = params;

    const conditions = [
      `organization_id = {organizationId:String}`,
      `timestamp >= parseDateTime64BestEffort({fromTime:String}, 3)`,
      `timestamp <= parseDateTime64BestEffort({toTime:String}, 3)`,
    ];

    if (instanceId) {
      conditions.push(`instance_id = {instanceId:String}`);
    }

    const query = `
      SELECT
        event_type AS eventType,
        count() AS count
      FROM ${this.q(this.BASE_TABLE)}
      WHERE ${conditions.join(" AND ")}
      GROUP BY event_type
      ORDER BY count DESC
    `;

    const queryParams: Record<string, unknown> = {
      organizationId,
      fromTime: startTime.toISOString(),
      toTime: endTime.toISOString(),
    };

    if (instanceId) queryParams.instanceId = instanceId;

    const result = await this.clickhouse.getClient().query({
      query,
      query_params: queryParams,
      format: "JSONEachRow",
    });

    const rows = (await result.json()) as Array<{ eventType: string; count: string }>;
    return rows.map((r) => ({
      eventType: String(r.eventType),
      count: Number(r.count),
    }));
  }
}
