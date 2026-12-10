import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateFirewallCredentialsTable1727000000020 implements MigrationInterface {
  name = 'CreateFirewallCredentialsTable1727000000020';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE firewall_credentials (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        organization_id UUID NOT NULL,
        device_id UUID NOT NULL,
        auth_type VARCHAR(50) NOT NULL,
        encrypted_secret TEXT NOT NULL,
        created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        deleted_at TIMESTAMPTZ,
        CONSTRAINT fk_fw_credential_device FOREIGN KEY (device_id)
          REFERENCES firewall_devices(id) ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`CREATE INDEX idx_fw_credentials_org ON firewall_credentials(organization_id)`);
    await queryRunner.query(`CREATE INDEX idx_fw_credentials_device ON firewall_credentials(device_id)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS firewall_credentials`);
  }
}
