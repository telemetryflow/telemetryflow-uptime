import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateNetworkSensorsTable1726000000030 implements MigrationInterface {
  name = 'CreateNetworkSensorsTable1726000000030';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE network_sensors (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        organization_id UUID NOT NULL,
        workspace_id UUID,
        device_id UUID NOT NULL,
        probe_id UUID NOT NULL,
        group_id UUID,
        name VARCHAR(255) NOT NULL,
        sensor_type VARCHAR(100) NOT NULL,
        protocol VARCHAR(30) NOT NULL,
        polling_interval INTEGER NOT NULL DEFAULT 60,
        last_value DOUBLE PRECISION,
        last_status VARCHAR(20) NOT NULL DEFAULT 'none',
        last_error TEXT,
        warning_threshold DOUBLE PRECISION,
        error_threshold DOUBLE PRECISION,
        threshold_direction VARCHAR(10),
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        deleted_at TIMESTAMPTZ,
        CONSTRAINT fk_net_sensor_probe FOREIGN KEY (probe_id)
          REFERENCES network_probes(id) ON DELETE CASCADE,
        CONSTRAINT fk_net_sensor_group FOREIGN KEY (group_id)
          REFERENCES network_device_groups(id) ON DELETE SET NULL,
        CONSTRAINT chk_net_sensor_status CHECK (last_status IN ('ok', 'warning', 'error', 'none')),
        CONSTRAINT chk_net_sensor_direction CHECK (threshold_direction IS NULL OR threshold_direction IN ('above', 'below'))
      )
    `);

    await queryRunner.query(`CREATE INDEX idx_net_sensors_org ON network_sensors(organization_id)`);
    await queryRunner.query(`CREATE INDEX idx_net_sensors_workspace ON network_sensors(workspace_id)`);
    await queryRunner.query(`CREATE INDEX idx_net_sensors_device ON network_sensors(device_id)`);
    await queryRunner.query(`CREATE INDEX idx_net_sensors_probe ON network_sensors(probe_id)`);
    await queryRunner.query(`CREATE INDEX idx_net_sensors_group ON network_sensors(group_id)`);
    await queryRunner.query(`CREATE INDEX idx_net_sensors_type ON network_sensors(sensor_type)`);
    await queryRunner.query(`CREATE INDEX idx_net_sensors_status ON network_sensors(last_status)`);
    await queryRunner.query(`CREATE INDEX idx_net_sensors_org_device ON network_sensors(organization_id, device_id)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS network_sensors`);
  }
}
