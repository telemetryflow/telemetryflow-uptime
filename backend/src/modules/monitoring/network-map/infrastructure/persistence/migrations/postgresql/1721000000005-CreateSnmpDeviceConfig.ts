import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Creates network_map_snmp_configs table.
 * Stores per-device SNMP credentials and polling configuration.
 * Supports SNMPv1, v2c, and v3.
 */
export class CreateSnmpDeviceConfig1721000000005 implements MigrationInterface {
  name = "CreateSnmpDeviceConfig1721000000005";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TYPE snmp_version AS ENUM ('v1', 'v2c', 'v3');
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS network_map_snmp_configs (
        id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        node_id             UUID NOT NULL REFERENCES network_map_nodes(id) ON DELETE CASCADE,
        organization_id     UUID NOT NULL,

        -- SNMPv2c / v1
        version             snmp_version NOT NULL DEFAULT 'v2c',
        host                VARCHAR(255) NOT NULL,
        port                INTEGER NOT NULL DEFAULT 161,
        community           VARCHAR(255),

        -- SNMPv3 credentials
        security_name       VARCHAR(255),
        auth_protocol       VARCHAR(16),   -- MD5 | SHA | SHA256 | SHA512
        auth_key            VARCHAR(255),
        priv_protocol       VARCHAR(16),   -- DES | AES | AES256
        priv_key            VARCHAR(255),
        security_level      VARCHAR(32),   -- noAuthNoPriv | authNoPriv | authPriv

        -- Polling configuration
        poll_interval_sec   INTEGER NOT NULL DEFAULT 60,
        enabled             BOOLEAN NOT NULL DEFAULT true,

        -- OIDs to poll (optional overrides; NULL = use defaults)
        custom_oids         JSONB,

        -- Status tracking
        last_polled_at      TIMESTAMPTZ,
        last_error          TEXT,
        consecutive_errors  INTEGER NOT NULL DEFAULT 0,

        created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),

        CONSTRAINT uq_snmp_config_node UNIQUE (node_id)
      );
    `);

    await queryRunner.query(`CREATE INDEX idx_snmp_configs_org ON network_map_snmp_configs (organization_id)`);
    await queryRunner.query(`CREATE INDEX idx_snmp_configs_enabled ON network_map_snmp_configs (enabled) WHERE enabled = true`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS network_map_snmp_configs`);
    await queryRunner.query(`DROP TYPE IF EXISTS snmp_version`);
  }
}
