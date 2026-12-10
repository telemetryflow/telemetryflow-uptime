import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateNetworkDeviceGroupsTable1726000000020 implements MigrationInterface {
  name = 'CreateNetworkDeviceGroupsTable1726000000020';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE network_device_groups (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        organization_id UUID NOT NULL,
        workspace_id UUID,
        probe_id UUID NOT NULL,
        name VARCHAR(255) NOT NULL,
        parent_group_id UUID,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        deleted_at TIMESTAMPTZ,
        CONSTRAINT fk_net_group_probe FOREIGN KEY (probe_id)
          REFERENCES network_probes(id) ON DELETE CASCADE,
        CONSTRAINT fk_net_group_parent FOREIGN KEY (parent_group_id)
          REFERENCES network_device_groups(id) ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`CREATE INDEX idx_net_groups_org ON network_device_groups(organization_id)`);
    await queryRunner.query(`CREATE INDEX idx_net_groups_workspace ON network_device_groups(workspace_id)`);
    await queryRunner.query(`CREATE INDEX idx_net_groups_probe ON network_device_groups(probe_id)`);
    await queryRunner.query(`CREATE INDEX idx_net_groups_parent ON network_device_groups(parent_group_id)`);
    await queryRunner.query(`CREATE INDEX idx_net_groups_org_probe ON network_device_groups(organization_id, probe_id)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS network_device_groups`);
  }
}
