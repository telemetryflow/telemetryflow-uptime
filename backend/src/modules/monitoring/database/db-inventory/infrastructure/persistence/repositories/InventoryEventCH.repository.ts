import { Injectable, Logger } from '@nestjs/common';
import { createClient } from '@clickhouse/client';
import { IInventoryEventRepository, InventoryEvent } from '../../../domain/repositories/IInventoryEventRepository';

@Injectable()
export class InventoryEventCHRepository implements IInventoryEventRepository {
  private readonly logger = new Logger(InventoryEventCHRepository.name);

  private readonly client = createClient({
    url: `http://${process.env.CLICKHOUSE_HOST || 'localhost'}:${process.env.CLICKHOUSE_PORT || '8123'}`,
    username: process.env.CLICKHOUSE_USER || 'default',
    password: process.env.CLICKHOUSE_PASSWORD || '',
    database: process.env.CLICKHOUSE_DB || 'telemetryflow_db',
  });

  private get db(): string {
    return process.env.CLICKHOUSE_DB || 'telemetryflow_db';
  }

  async insert(event: InventoryEvent): Promise<void> {
    try {
      await this.client.insert({
        table: `${this.db}.db_inventory_events`,
        values: [
          {
            timestamp: event.timestamp.toISOString(),
            event_type: event.eventType,
            instance_id: event.instanceId,
            instance_type: event.instanceType,
            instance_name: event.instanceName,
            actor: event.actor,
            old_value: event.oldValue ?? '',
            new_value: event.newValue ?? '',
            details: event.details ?? '',
            organization_id: event.organizationId,
            workspace_id: event.workspaceId ?? '',
          },
        ],
        format: 'JSONEachRow',
      });
    } catch (err: any) {
      // Log but do not throw — a missing/unreachable ClickHouse table must not
      // block core write operations (register, deregister, status update, etc.)
      this.logger.warn(`Failed to insert event (table may not exist yet — run pnpm db:migrate:clickhouse): ${err?.message ?? err}`);
    }
  }

  async queryByInstance(instanceId: string, from: Date, to: Date): Promise<InventoryEvent[]> {
    const result = await this.client.query({
      query: `
        SELECT * FROM ${this.db}.db_inventory_events
        WHERE instance_id = {instanceId:UUID}
          AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
          AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
        ORDER BY timestamp DESC
        LIMIT 500
      `,
      query_params: {
        instanceId,
        from: from.toISOString(),
        to: to.toISOString(),
      },
      format: 'JSONEachRow',
    });

    const rows = (await result.json()) as any[];
    return rows.map((r) => ({
      timestamp: new Date(r.timestamp),
      eventType: r.event_type,
      instanceId: r.instance_id,
      instanceType: r.instance_type,
      instanceName: r.instance_name,
      actor: r.actor,
      oldValue: r.old_value,
      newValue: r.new_value,
      details: r.details,
      organizationId: r.organization_id,
      workspaceId: r.workspace_id,
    }));
  }
}
