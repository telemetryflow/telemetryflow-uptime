import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * IRM: add `fingerprint` to rca_analyses so an RCA can be DEDUPED by the alert's
 * fingerprint. Identical alerts (same fingerprint) — even across distinct
 * incidents — should share a SINGLE RCA report instead of each regenerating /
 * overwriting one. The column is nullable (legacy rows keep resolving by
 * incident_id); an index supports the fingerprint dedupe lookup.
 */
export class AddRcaFingerprint1716000000020 implements MigrationInterface {
  name = "AddRcaFingerprint1716000000020";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE rca_analyses ADD COLUMN IF NOT EXISTS fingerprint varchar(255)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS IDX_rca_analyses_org_fingerprint
         ON rca_analyses (organization_id, fingerprint)`,
    );
    // One COMPLETED RCA per (org, fingerprint) — the dedupe invariant.
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS UQ_rca_analyses_fingerprint_completed
         ON rca_analyses (organization_id, fingerprint)
         WHERE status = 'completed' AND deleted_at IS NULL AND fingerprint IS NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS UQ_rca_analyses_fingerprint_completed`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS IDX_rca_analyses_org_fingerprint`,
    );
    await queryRunner.query(
      `ALTER TABLE rca_analyses DROP COLUMN IF EXISTS fingerprint`,
    );
  }
}
