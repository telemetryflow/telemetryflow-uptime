import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Dedupe service_map_services and add a fingerprint (unique) constraint so the
 * K8s sync can never accumulate duplicate rows again.
 *
 * Background: SyncK8sServices had no unique key on (organization_id, name), so
 * repeated/concurrent runs created duplicate service rows (observed ~17x per
 * service — 591 rows for 36 real services). That bloats the table, slows the
 * topology query, and scatters dependency edges across duplicate UUIDs.
 *
 * up():
 *  1. Collapse duplicates: keep the EARLIEST row per (organization_id,
 *     lower(name)); re-point every FK (service_map_dependencies.source/target,
 *     service_map_metrics.service_id) to the survivor; delete the duplicates.
 *  2. Dedupe the (now re-pointed) dependency edges + drop any self-loops.
 *  3. Add the fingerprint: a UNIQUE index on (organization_id, lower(name))
 *     WHERE deleted_at IS NULL — the natural identity of a service. From here
 *     the sync MUST upsert against this key (ON CONFLICT), never blind-INSERT.
 */
export class DedupeAndConstrainServiceMapServices1720000000004
  implements MigrationInterface
{
  public async up(queryRunner: QueryRunner): Promise<void> {
    // ── 1. Collapse duplicate service rows ─────────────────────────────────
    // survivor = earliest created_at (then lowest id) per (org, lower(name)).
    await queryRunner.query(`
      CREATE TEMP TABLE _svc_survivor ON COMMIT DROP AS
        SELECT DISTINCT ON (organization_id, lower(name))
          id AS survivor_id, organization_id, lower(name) AS lname
        FROM service_map_services
        WHERE deleted_at IS NULL
        ORDER BY organization_id, lower(name), created_at ASC, id ASC;
    `);
    await queryRunner.query(`
      CREATE TEMP TABLE _svc_map ON COMMIT DROP AS
        SELECT s.id AS old_id, v.survivor_id
        FROM service_map_services s
        JOIN _svc_survivor v
          ON v.organization_id = s.organization_id AND v.lname = lower(s.name)
        WHERE s.deleted_at IS NULL AND s.id <> v.survivor_id;
    `);

    // Re-point every foreign key to the survivor before deleting duplicates.
    await queryRunner.query(`
      UPDATE service_map_dependencies d SET source_service_id = m.survivor_id
      FROM _svc_map m WHERE d.source_service_id = m.old_id;
    `);
    await queryRunner.query(`
      UPDATE service_map_dependencies d SET target_service_id = m.survivor_id
      FROM _svc_map m WHERE d.target_service_id = m.old_id;
    `);
    await queryRunner.query(`
      UPDATE service_map_metrics mt SET service_id = m.survivor_id
      FROM _svc_map m WHERE mt.service_id = m.old_id;
    `);

    // Delete the duplicate service rows.
    await queryRunner.query(`
      DELETE FROM service_map_services s USING _svc_map m WHERE s.id = m.old_id;
    `);

    // ── 2. Dedupe the re-pointed dependency edges + drop self-loops ─────────
    await queryRunner.query(`
      DELETE FROM service_map_dependencies a USING service_map_dependencies b
      WHERE a.ctid < b.ctid
        AND a.organization_id = b.organization_id
        AND a.source_service_id = b.source_service_id
        AND a.target_service_id = b.target_service_id;
    `);
    await queryRunner.query(`
      DELETE FROM service_map_dependencies WHERE source_service_id = target_service_id;
    `);

    // ── 3. Fingerprint: unique identity per (org, lower(name)) among live rows ─
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS uq_service_map_services_org_name
      ON service_map_services (organization_id, lower(name))
      WHERE deleted_at IS NULL;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // The dedupe is not reversible; only the constraint is dropped.
    await queryRunner.query(
      `DROP INDEX IF EXISTS uq_service_map_services_org_name;`,
    );
  }
}
