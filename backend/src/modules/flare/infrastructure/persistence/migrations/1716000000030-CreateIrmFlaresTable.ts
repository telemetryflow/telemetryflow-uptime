import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * IRM: create the irm_flares table — redacted agent diagnostic bundles uploaded
 * for support / Incident Response Management (POST /api/v2/irm/flares). v1 stores
 * the archive bytes inline (`archive bytea`); a unique (organization_id, sha256)
 * index makes re-uploads idempotent. Migration range 1716* is the IRM context.
 */
export class CreateIrmFlaresTable1716000000030 implements MigrationInterface {
  name = "CreateIrmFlaresTable1716000000030";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS irm_flares (
        id                uuid PRIMARY KEY,
        organization_id   uuid NOT NULL,
        incident_id       uuid NULL,
        incident_ref      varchar(128) NULL,
        filename          varchar(255) NOT NULL,
        size_bytes        integer NOT NULL,
        sha256            char(64) NOT NULL,
        hostname          varchar(255) NOT NULL,
        agent_key_id      uuid NOT NULL,
        storage_backend   varchar(16) NOT NULL DEFAULT 'db',
        storage_key       text NULL,
        archive           bytea NOT NULL,
        status            varchar(16) NOT NULL DEFAULT 'received',
        created_at        timestamptz NOT NULL DEFAULT now(),
        deleted_at        timestamptz NULL
      )
    `);

    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_irm_flares_org" ON irm_flares (organization_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_irm_flares_org_created" ON irm_flares (organization_id, created_at)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_irm_flares_org_incident" ON irm_flares (organization_id, incident_id)`,
    );
    // Idempotency anchor: one live row per (org, archive checksum).
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_irm_flares_org_sha"
       ON irm_flares (organization_id, sha256)
       WHERE deleted_at IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // DESTRUCTIVE: v1 stores the archive bytes inline in this table, so dropping
    // it permanently deletes every uploaded flare (there is no external object
    // store to fall back to). Only run in a reversible/dev context or after the
    // flares have been exported.
    await queryRunner.query(`DROP TABLE IF EXISTS irm_flares`);
  }
}
