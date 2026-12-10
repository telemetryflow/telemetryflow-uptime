import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * IRM: add `fingerprint` to `postmortems` so "Sync RCA" can fall back to
 * matching a completed RCA by the alert fingerprint (rule + labels).
 *
 * An alert that fires repeatedly produces a new `alert_instances` row — and
 * thus a new incident id — per firing. A completed RCA (e.g. generated from
 * the AI chatbox on one firing) can therefore be linked to a DIFFERENT
 * incident id than a postmortem published from another firing, so the old
 * `findByIncidentId` lookup misses it. The fingerprint is stable across
 * firings and is already stored on both `alert_instances` and `rca_analyses`;
 * carrying it on `postmortems` gives Sync RCA a stable cross-key.
 *
 * The column is nullable (legacy rows keep resolving by incident_id). Existing
 * rows are backfilled from `alert_instances.fingerprint` via the postmortem's
 * incident_id so already-published postmortems can sync immediately.
 */
export class AddPostmortemFingerprint1716000000021
  implements MigrationInterface
{
  name = "AddPostmortemFingerprint1716000000021";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE postmortems ADD COLUMN IF NOT EXISTS fingerprint varchar(255)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS IDX_postmortems_org_fingerprint
         ON postmortems (organization_id, fingerprint)`,
    );
    // Backfill: the postmortem's incident_id IS an alert_instances.id, so join
    // to carry over that instance's stable fingerprint. Only fills rows that
    // still have a null fingerprint and whose source instance still exists.
    await queryRunner.query(
      `UPDATE postmortems p
         SET fingerprint = ai.fingerprint
        FROM alert_instances ai
       WHERE ai.id = p.incident_id
         AND p.fingerprint IS NULL
         AND ai.fingerprint IS NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS IDX_postmortems_org_fingerprint`,
    );
    await queryRunner.query(
      `ALTER TABLE postmortems DROP COLUMN IF EXISTS fingerprint`,
    );
  }
}
