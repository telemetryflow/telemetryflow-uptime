import { Logger } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';
import {
  resolveSeedOrgIdSync,
  SEED_WORKSPACE_ID as WORKSPACE_ID,
  SEED_TENANT_ID as TENANT_ID,
} from '@/database/shared/seed-constants';
const INSTANCE_ID = 'a0000000-0000-0000-0000-000000000010';

export class DynamoDBTableSeed {
  private readonly logger = new Logger(DynamoDBTableSeed.name);

  async run(queryRunner: any): Promise<void> {
    const ORG_ID = resolveSeedOrgIdSync();
    const tables = [
      {
        id: uuidv4(),
        name: 'Users',
        instance_id: INSTANCE_ID,
        region: 'us-east-1',
        table_arn: `arn:aws:dynamodb:us-east-1:123456789012:table/Users`,
        table_status: 'ACTIVE',
        billing_mode: 'PAY_PER_REQUEST',
        table_class: 'STANDARD',
        item_count: 1500000,
        size_bytes: 536870912,
        key_schema: JSON.stringify([{ AttributeName: 'userId', KeyType: 'HASH' }]),
        attribute_definitions: JSON.stringify([{ AttributeName: 'userId', AttributeType: 'S' }]),
        gsi_config: JSON.stringify([
          { IndexName: 'EmailIndex', KeySchema: [{ AttributeName: 'email', KeyType: 'HASH' }], Projection: { ProjectionType: 'ALL' }, IndexStatus: 'ACTIVE', ItemCount: 1500000, IndexSizeBytes: 268435456 },
        ]),
        lsi_config: '[]',
        replica_regions: JSON.stringify([{ RegionName: 'eu-west-1', ReplicaStatus: 'ACTIVE' }, { RegionName: 'ap-southeast-3', ReplicaStatus: 'ACTIVE' }]),
        auto_scaling_config: '{}',
        stream_enabled: true,
        stream_arn: `arn:aws:dynamodb:us-east-1:123456789012:table/Users/stream/2024-01-01T00:00:00.000`,
        stream_view_type: 'NEW_AND_OLD_IMAGES',
        sse_enabled: true,
        point_in_time_recovery: true,
        ttl_enabled: true,
        ttl_attribute: 'expiresAt',
        tags: JSON.stringify({ Environment: 'production', Team: 'backend' }),
        provider: 'aws-dynamodb',
        organization_id: ORG_ID,
        workspace_id: WORKSPACE_ID,
        tenant_id: TENANT_ID,
      },
      {
        id: uuidv4(),
        name: 'Orders',
        instance_id: INSTANCE_ID,
        region: 'us-east-1',
        table_arn: `arn:aws:dynamodb:us-east-1:123456789012:table/Orders`,
        table_status: 'ACTIVE',
        billing_mode: 'PROVISIONED',
        table_class: 'STANDARD',
        item_count: 8500000,
        size_bytes: 3221225472,
        key_schema: JSON.stringify([{ AttributeName: 'orderId', KeyType: 'HASH' }]),
        attribute_definitions: JSON.stringify([{ AttributeName: 'orderId', AttributeType: 'S' }]),
        gsi_config: '[]',
        lsi_config: '[]',
        replica_regions: '[]',
        auto_scaling_config: JSON.stringify({ read: { min: 100, max: 1000, target: 70 }, write: { min: 50, max: 500, target: 70 } }),
        stream_enabled: false,
        sse_enabled: true,
        point_in_time_recovery: true,
        ttl_enabled: false,
        tags: JSON.stringify({ Environment: 'production' }),
        provider: 'aws-dynamodb',
        organization_id: ORG_ID,
        workspace_id: WORKSPACE_ID,
        tenant_id: TENANT_ID,
      },
      {
        id: uuidv4(),
        name: 'Products',
        instance_id: INSTANCE_ID,
        region: 'us-east-1',
        table_arn: `arn:aws:dynamodb:us-east-1:123456789012:table/Products`,
        table_status: 'ACTIVE',
        billing_mode: 'PAY_PER_REQUEST',
        table_class: 'STANDARD_INFREQUENT_ACCESS',
        item_count: 500000,
        size_bytes: 134217728,
        key_schema: JSON.stringify([{ AttributeName: 'productId', KeyType: 'HASH' }]),
        attribute_definitions: JSON.stringify([{ AttributeName: 'productId', AttributeType: 'S' }]),
        gsi_config: JSON.stringify([
          { IndexName: 'CategoryIndex', KeySchema: [{ AttributeName: 'category', KeyType: 'HASH' }], Projection: { ProjectionType: 'ALL' }, IndexStatus: 'ACTIVE', ItemCount: 500000, IndexSizeBytes: 67108864 },
          { IndexName: 'PriceIndex', KeySchema: [{ AttributeName: 'priceRange', KeyType: 'HASH' }, { AttributeName: 'createdAt', KeyType: 'RANGE' }], Projection: { ProjectionType: 'KEYS_ONLY' }, IndexStatus: 'ACTIVE', ItemCount: 500000, IndexSizeBytes: 33554432 },
        ]),
        lsi_config: '[]',
        replica_regions: '[]',
        auto_scaling_config: '{}',
        stream_enabled: true,
        stream_arn: `arn:aws:dynamodb:us-east-1:123456789012:table/Products/stream/2024-02-15T00:00:00.000`,
        stream_view_type: 'NEW_IMAGE',
        sse_enabled: true,
        point_in_time_recovery: true,
        ttl_enabled: false,
        tags: JSON.stringify({ Environment: 'production', Team: 'catalog' }),
        provider: 'aws-dynamodb',
        organization_id: ORG_ID,
        workspace_id: WORKSPACE_ID,
        tenant_id: TENANT_ID,
      },
      {
        id: uuidv4(),
        name: 'Sessions',
        instance_id: INSTANCE_ID,
        region: 'us-east-1',
        table_arn: `arn:aws:dynamodb:us-east-1:123456789012:table/Sessions`,
        table_status: 'ACTIVE',
        billing_mode: 'PAY_PER_REQUEST',
        table_class: 'STANDARD',
        item_count: 25000,
        size_bytes: 10485760,
        key_schema: JSON.stringify([{ AttributeName: 'sessionId', KeyType: 'HASH' }]),
        attribute_definitions: JSON.stringify([{ AttributeName: 'sessionId', AttributeType: 'S' }]),
        gsi_config: '[]',
        lsi_config: '[]',
        replica_regions: '[]',
        auto_scaling_config: '{}',
        stream_enabled: false,
        sse_enabled: false,
        point_in_time_recovery: false,
        ttl_enabled: true,
        ttl_attribute: 'expiresAt',
        tags: JSON.stringify({ Environment: 'production', Team: 'auth' }),
        provider: 'aws-dynamodb',
        organization_id: ORG_ID,
        workspace_id: WORKSPACE_ID,
        tenant_id: TENANT_ID,
      },
      {
        id: uuidv4(),
        name: 'Analytics',
        instance_id: INSTANCE_ID,
        region: 'eu-west-1',
        table_arn: `arn:aws:dynamodb:eu-west-1:123456789012:table/Analytics`,
        table_status: 'ACTIVE',
        billing_mode: 'PROVISIONED',
        table_class: 'STANDARD',
        item_count: 50000000,
        size_bytes: 21474836480,
        key_schema: JSON.stringify([{ AttributeName: 'eventId', KeyType: 'HASH' }, { AttributeName: 'timestamp', KeyType: 'RANGE' }]),
        attribute_definitions: JSON.stringify([{ AttributeName: 'eventId', AttributeType: 'S' }, { AttributeName: 'timestamp', AttributeType: 'N' }]),
        gsi_config: JSON.stringify([
          { IndexName: 'TimestampIndex', KeySchema: [{ AttributeName: 'timestamp', KeyType: 'HASH' }], Projection: { ProjectionType: 'ALL' }, IndexStatus: 'ACTIVE', ItemCount: 50000000, IndexSizeBytes: 10737418240 },
        ]),
        lsi_config: '[]',
        replica_regions: JSON.stringify([{ RegionName: 'us-east-1', ReplicaStatus: 'ACTIVE' }]),
        auto_scaling_config: JSON.stringify({ read: { min: 500, max: 5000, target: 70 }, write: { min: 200, max: 2000, target: 70 } }),
        stream_enabled: true,
        stream_arn: `arn:aws:dynamodb:eu-west-1:123456789012:table/Analytics/stream/2024-03-01T00:00:00.000`,
        stream_view_type: 'NEW_AND_OLD_IMAGES',
        sse_enabled: true,
        point_in_time_recovery: true,
        ttl_enabled: true,
        ttl_attribute: 'retentionDate',
        tags: JSON.stringify({ Environment: 'production', Team: 'analytics', DataClass: 'sensitive' }),
        provider: 'aws-dynamodb',
        organization_id: ORG_ID,
        workspace_id: WORKSPACE_ID,
        tenant_id: TENANT_ID,
      },
    ];

    for (const table of tables) {
      await queryRunner.query(
        `INSERT INTO db_dynamodb_tables (id, name, instance_id, region, table_arn, table_status, billing_mode, table_class, item_count, size_bytes, key_schema, attribute_definitions, gsi_config, lsi_config, replica_regions, auto_scaling_config, stream_enabled, stream_arn, stream_view_type, sse_enabled, point_in_time_recovery, ttl_enabled, ttl_attribute, tags, provider, organization_id, workspace_id, tenant_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26, $27, $28) ON CONFLICT DO NOTHING`,
        [table.id, table.name, table.instance_id, table.region, table.table_arn, table.table_status, table.billing_mode, table.table_class, table.item_count, table.size_bytes, table.key_schema, table.attribute_definitions, table.gsi_config, table.lsi_config, table.replica_regions, table.auto_scaling_config, table.stream_enabled, table.stream_arn, table.stream_view_type, table.sse_enabled, table.point_in_time_recovery, table.ttl_enabled, table.ttl_attribute, table.tags, table.provider, table.organization_id, table.workspace_id, table.tenant_id],
      );
    }
    this.logger.log(`Seeded ${tables.length} DynamoDB tables`);
  }
}

export class DynamoDBAlertRuleSeed {
  private readonly logger = new Logger(DynamoDBAlertRuleSeed.name);

  async run(queryRunner: any): Promise<void> {
    const ORG_ID = resolveSeedOrgIdSync();
    // Get table IDs
    const tables = await queryRunner.query(`SELECT id, name FROM db_dynamodb_tables WHERE organization_id = '${ORG_ID}'`);
    if (tables.length === 0) return;

    const rules = [];
    for (const table of tables) {
      rules.push(
        { name: `High Read Throttle - ${table.name}`, rule_type: 'THROTTLE', metric_name: 'db.dynamodb.read_throttle_events', operator: 'gt', threshold: 100, severity: 'warning' },
        { name: `High Write Throttle - ${table.name}`, rule_type: 'THROTTLE', metric_name: 'db.dynamodb.write_throttle_events', operator: 'gt', threshold: 50, severity: 'warning' },
        { name: `High Latency - ${table.name}`, rule_type: 'LATENCY', metric_name: 'db.dynamodb.successful_request_latency', operator: 'gt', threshold: 500, severity: 'critical' },
      );
    }

    for (const rule of rules) {
      const tableId = tables.find((t: any) => rule.name.includes(t.name))?.id;
      if (!tableId) continue;
      await queryRunner.query(
        `INSERT INTO db_dynamodb_alert_rules (id, name, table_id, rule_type, metric_name, operator, threshold, duration_seconds, state, severity, enabled, notification_channels, labels, annotations, organization_id, workspace_id, tenant_id) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17) ON CONFLICT DO NOTHING`,
        [uuidv4(), rule.name, tableId, rule.rule_type, rule.metric_name, rule.operator, rule.threshold, 300, 'OK', rule.severity, true, '[]', '{}', '{}', ORG_ID, WORKSPACE_ID, TENANT_ID],
      );
    }
    this.logger.log(`Seeded ${rules.length} alert rules`);
  }
}
