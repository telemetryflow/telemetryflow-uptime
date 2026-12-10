import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * IRM: create the irm_incidents table — first-class incidents correlated from
 * firing alert instances (grouped by correlation key). Migration range 1716*
 * is reserved for the IRM bounded context.
 */
export class CreateIncidentsTable1716000000001 implements MigrationInterface {
  name = "CreateIncidentsTable1716000000001";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS irm_incidents (
        id                 uuid PRIMARY KEY,
        organization_id    uuid NOT NULL,
        correlation_key    varchar(512) NOT NULL,
        title              varchar(512) NOT NULL,
        severity           varchar(20) NOT NULL,
        status             varchar(20) NOT NULL DEFAULT 'open',
        alert_instance_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
        first_seen_at      timestamptz NOT NULL,
        last_seen_at       timestamptz NOT NULL,
        acknowledged_at    timestamptz NULL,
        resolved_at        timestamptz NULL,
        created_at         timestamptz NOT NULL DEFAULT now(),
        updated_at         timestamptz NOT NULL DEFAULT now(),
        deleted_at         timestamptz NULL
      )
    `);

    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_irm_incidents_org" ON irm_incidents (organization_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_irm_incidents_org_status" ON irm_incidents (organization_id, status)`,
    );
    // Only one non-resolved incident per correlation key per org (dedup anchor).
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_irm_incidents_open_key"
       ON irm_incidents (organization_id, correlation_key)
       WHERE status <> 'resolved' AND deleted_at IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS irm_incidents`);
  }
}
