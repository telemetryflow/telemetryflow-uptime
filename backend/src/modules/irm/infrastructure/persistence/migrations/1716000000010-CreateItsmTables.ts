import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * IRM Wave 6: ITSM bi-directional sync tables.
 *  - irm_itsm_connections: org-scoped connectors (ServiceNow / Jira). Credentials
 *    and webhook secret are stored ONLY as AES-256-GCM cipher envelopes (jsonb) —
 *    no plaintext credential column exists.
 *  - irm_itsm_sync_records: incident ↔ external-ticket links (outbound dedup +
 *    inbound reverse-lookup).
 * Migration range 1716* is reserved for the IRM bounded context.
 */
export class CreateItsmTables1716000000010 implements MigrationInterface {
  name = "CreateItsmTables1716000000010";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS irm_itsm_connections (
        id                        uuid PRIMARY KEY,
        organization_id           uuid NOT NULL,
        provider                  varchar(32) NOT NULL,
        name                      varchar(200) NOT NULL,
        base_url                  varchar(1024) NOT NULL,
        encrypted_credentials     jsonb NOT NULL,
        project_key               varchar(128) NULL,
        encrypted_webhook_secret  jsonb NULL,
        enabled                   boolean NOT NULL DEFAULT true,
        sync_direction            varchar(20) NOT NULL DEFAULT 'bidirectional',
        metadata                  jsonb NOT NULL DEFAULT '{}'::jsonb,
        created_at                timestamptz NOT NULL DEFAULT now(),
        updated_at                timestamptz NOT NULL DEFAULT now(),
        deleted_at                timestamptz NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_irm_itsm_conn_org" ON irm_itsm_connections (organization_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_irm_itsm_conn_org_provider" ON irm_itsm_connections (organization_id, provider)`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS irm_itsm_sync_records (
        id                   uuid PRIMARY KEY,
        organization_id      uuid NOT NULL,
        connection_id        uuid NOT NULL,
        provider             varchar(32) NOT NULL,
        incident_id          uuid NOT NULL,
        external_ticket_id   varchar(256) NOT NULL,
        external_url         varchar(1024) NULL,
        sync_state           varchar(20) NOT NULL DEFAULT 'synced',
        last_error           text NULL,
        last_synced_at       timestamptz NULL,
        created_at           timestamptz NOT NULL DEFAULT now(),
        updated_at           timestamptz NOT NULL DEFAULT now(),
        deleted_at           timestamptz NULL
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_irm_itsm_sync_incident" ON irm_itsm_sync_records (incident_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_irm_itsm_sync_org" ON irm_itsm_sync_records (organization_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_irm_itsm_sync_conn_external" ON irm_itsm_sync_records (connection_id, external_ticket_id)`,
    );
    // One link per (connection, incident).
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_irm_itsm_sync_conn_incident"
       ON irm_itsm_sync_records (connection_id, incident_id)
       WHERE deleted_at IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS irm_itsm_sync_records`);
    await queryRunner.query(`DROP TABLE IF EXISTS irm_itsm_connections`);
  }
}
