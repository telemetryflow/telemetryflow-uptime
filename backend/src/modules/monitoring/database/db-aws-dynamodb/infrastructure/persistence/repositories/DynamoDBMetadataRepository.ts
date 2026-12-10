import { Injectable } from '@nestjs/common';
import { ClickHouseService } from '@/shared/clickhouse/clickhouse.service';
import { IDynamoDBMetadataRepository, DynamoDBMetadataSnapshot } from '../../../domain/repositories/IDynamoDBMetadataRepository';

@Injectable()
export class DynamoDBMetadataRepositoryImpl implements IDynamoDBMetadataRepository {
  private readonly chClient = this.clickhouse.getClient();

  constructor(private readonly clickhouse: ClickHouseService) {}

  async insertSnapshot(snapshot: DynamoDBMetadataSnapshot): Promise<void> {
    await this.chClient.insert({
      table: 'db_dynamodb_table_metadata',
      values: [{
        snapshot_id: snapshot.snapshotId,
        timestamp: snapshot.timestamp.toISOString(),
        tenant_id: snapshot.tenantId || '',
        organization_id: snapshot.organizationId,
        workspace_id: snapshot.workspaceId || '',
        instance_id: snapshot.instanceId,
        region: snapshot.region,
        table_name: snapshot.tableName,
        table_arn: snapshot.tableArn || '',
        table_status: snapshot.tableStatus || '',
        billing_mode: snapshot.billingMode || '',
        table_class: snapshot.tableClass || '',
        item_count: snapshot.itemCount || 0,
        size_bytes: snapshot.sizeBytes || 0,
        key_schema: snapshot.keySchema || '{}',
        attribute_definitions: snapshot.attributeDefinitions || '[]',
        gsi_config: snapshot.gsiConfig || '[]',
        lsi_config: snapshot.lsiConfig || '[]',
        replica_regions: snapshot.replicaRegions || '[]',
        auto_scaling_config: snapshot.autoScalingConfig || '{}',
        stream_enabled: snapshot.streamEnabled ? 1 : 0,
        stream_arn: snapshot.streamArn || '',
        stream_view_type: snapshot.streamViewType || '',
        sse_enabled: snapshot.sseEnabled ? 1 : 0,
        point_in_time_recovery: snapshot.pointInTimeRecovery ? 1 : 0,
        ttl_enabled: snapshot.ttlEnabled ? 1 : 0,
        ttl_attribute: snapshot.ttlAttribute || '',
        tags: snapshot.tags || '{}',
        version: snapshot.version || 1,
      }],
      format: 'JSONEachRow',
    });
  }

  async getLatestSnapshot(tableName: string, region: string, organizationId: string): Promise<DynamoDBMetadataSnapshot | null> {
    const query = `
      SELECT * FROM db_dynamodb_table_metadata FINAL
      WHERE table_name = {tableName:String} AND region = {region:String} AND organization_id = {organizationId:String}
      ORDER BY version DESC LIMIT 1
    `;
    const result = await this.chClient.query({
      query,
      query_params: { tableName, region, organizationId },
      format: 'JSONEachRow',
    });
    const data = (await result.json()) as Record<string, unknown>[];
    if (data.length === 0) return null;
    return this.mapRow(data[0]);
  }

  async getSnapshotDiff(tableName: string, region: string, organizationId: string): Promise<{
    current: DynamoDBMetadataSnapshot | null;
    previous: DynamoDBMetadataSnapshot | null;
  }> {
    const query = `
      SELECT * FROM db_dynamodb_table_metadata FINAL
      WHERE table_name = {tableName:String} AND region = {region:String} AND organization_id = {organizationId:String}
      ORDER BY version DESC LIMIT 2
    `;
    const result = await this.chClient.query({
      query,
      query_params: { tableName, region, organizationId },
      format: 'JSONEachRow',
    });
    const data = (await result.json()) as Record<string, unknown>[];

    return {
      current: data[0] ? this.mapRow(data[0]) : null,
      previous: data[1] ? this.mapRow(data[1]) : null,
    };
  }

  private mapRow(row: Record<string, unknown>): DynamoDBMetadataSnapshot {
    return {
      snapshotId: String(row.snapshot_id ?? ''),
      timestamp: new Date(String(row.timestamp ?? '')),
      tenantId: String(row.tenant_id ?? ''),
      organizationId: String(row.organization_id ?? ''),
      workspaceId: String(row.workspace_id ?? ''),
      instanceId: String(row.instance_id ?? ''),
      region: String(row.region ?? ''),
      tableName: String(row.table_name ?? ''),
      tableArn: String(row.table_arn ?? ''),
      tableStatus: String(row.table_status ?? ''),
      billingMode: String(row.billing_mode ?? ''),
      tableClass: String(row.table_class ?? ''),
      itemCount: Number(row.item_count ?? 0),
      sizeBytes: Number(row.size_bytes ?? 0),
      keySchema: String(row.key_schema ?? '{}'),
      attributeDefinitions: String(row.attribute_definitions ?? '[]'),
      gsiConfig: String(row.gsi_config ?? '[]'),
      lsiConfig: String(row.lsi_config ?? '[]'),
      replicaRegions: String(row.replica_regions ?? '[]'),
      autoScalingConfig: String(row.auto_scaling_config ?? '{}'),
      streamEnabled: Number(row.stream_enabled ?? 0) === 1,
      streamArn: String(row.stream_arn ?? ''),
      streamViewType: String(row.stream_view_type ?? ''),
      sseEnabled: Number(row.sse_enabled ?? 0) === 1,
      pointInTimeRecovery: Number(row.point_in_time_recovery ?? 0) === 1,
      ttlEnabled: Number(row.ttl_enabled ?? 0) === 1,
      ttlAttribute: String(row.ttl_attribute ?? ''),
      tags: String(row.tags ?? '{}'),
      version: Number(row.version ?? 1),
    };
  }
}
