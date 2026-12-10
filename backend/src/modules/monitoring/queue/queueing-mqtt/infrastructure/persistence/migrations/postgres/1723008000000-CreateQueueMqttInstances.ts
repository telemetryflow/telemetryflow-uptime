import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableIndex,
} from 'typeorm';
import { BaseMigration } from '@/database/shared/BaseMigration';

export class CreateQueueMqttInstances1723008000000
  extends BaseMigration
  implements MigrationInterface
{
  name = 'CreateQueueMqttInstances1723008000000';
  moduleName = 'monitoring-queueing-mqtt';

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log('Creating queueing_mqtt_instances table...');

    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: 'queueing_mqtt_instances',
        columns: [
          {
            name: 'id',
            type: 'uuid',
            isPrimary: true,
            generationStrategy: 'uuid',
            default: 'uuid_generate_v4()',
          },
          { name: 'name', type: 'varchar', length: '255', isNullable: false },
          {
            name: 'type',
            type: 'varchar',
            length: '50',
            default: "'mqtt'",
          },
          {
            name: 'host',
            type: 'varchar',
            length: '500',
            isNullable: false,
          },
          { name: 'port', type: 'integer', default: 1883 },
          {
            name: 'status',
            type: 'varchar',
            length: '20',
            default: "'unknown'",
          },
          {
            name: 'connection_config',
            type: 'jsonb',
            default: "'{}'",
          },
          {
            name: 'last_seen_at',
            type: 'timestamptz',
            isNullable: true,
          },
          { name: 'metadata', type: 'jsonb', isNullable: true },
          { name: 'organization_id', type: 'uuid', isNullable: false },
          { name: 'workspace_id', type: 'uuid', isNullable: true },
          { name: 'tenant_id', type: 'uuid', isNullable: true },
          {
            name: 'created_at',
            type: 'timestamptz',
            default: 'now()',
          },
          {
            name: 'updated_at',
            type: 'timestamptz',
            default: 'now()',
          },
          {
            name: 'deleted_at',
            type: 'timestamptz',
            isNullable: true,
          },
        ],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      'queueing_mqtt_instances',
      new TableIndex({
        name: 'idx_queueing_mqtt_instances_org_status',
        columnNames: ['organization_id', 'status'],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      'queueing_mqtt_instances',
      new TableIndex({
        name: 'idx_queueing_mqtt_instances_org_type',
        columnNames: ['organization_id', 'type'],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      'queueing_mqtt_instances',
      new TableIndex({
        name: 'idx_queueing_mqtt_instances_last_seen',
        columnNames: ['last_seen_at'],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      'queueing_mqtt_instances',
      new TableIndex({
        name: 'IDX_queueing_mqtt_instances_deleted_at',
        columnNames: ['deleted_at'],
      }),
    );

    this.log('queueing_mqtt_instances table created successfully');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log('Dropping queueing_mqtt_instances table...');
    await queryRunner.dropTable('queueing_mqtt_instances', true, true, true);
    this.log('queueing_mqtt_instances table dropped');
  }
}
