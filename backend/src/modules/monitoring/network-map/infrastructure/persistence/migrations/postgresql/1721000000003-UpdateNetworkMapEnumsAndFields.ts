import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Network Map Migration: Update Enums and Add External Node Fields
 * Timestamp: 1721000000003
 *
 * - Expands node_type with: database, cache, cdn, dns, external
 * - Renames node_status: online→healthy, offline→down, adds maintenance
 * - Expands connection_type with: dns, icmp
 * - Adds external enrichment fields: provider, is_external, country_code, cloud_provider, asn
 * - Adds discovered_from, last_seen_at columns
 */
export class UpdateNetworkMapEnumsAndFields1721000000003 implements MigrationInterface {
  name = "UpdateNetworkMapEnumsAndFields1721000000003";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // ── 1. Expand node_type enum ─────────────────────────────────────────
    await queryRunner.query(
      `ALTER TYPE node_type ADD VALUE IF NOT EXISTS 'database'`,
    );
    await queryRunner.query(
      `ALTER TYPE node_type ADD VALUE IF NOT EXISTS 'cache'`,
    );
    await queryRunner.query(
      `ALTER TYPE node_type ADD VALUE IF NOT EXISTS 'cdn'`,
    );
    await queryRunner.query(
      `ALTER TYPE node_type ADD VALUE IF NOT EXISTS 'dns'`,
    );
    await queryRunner.query(
      `ALTER TYPE node_type ADD VALUE IF NOT EXISTS 'external'`,
    );

    // ── 2. Rebuild node_status enum (online→healthy, offline→down, +maintenance) ──
    //  PostgreSQL does not support removing enum values directly, so we:
    //  create new type, migrate data, swap column, drop old type
    await queryRunner.query(`
      CREATE TYPE node_status_v2 AS ENUM (
        'healthy', 'degraded', 'down', 'maintenance', 'unknown'
      )
    `);

    // Migrate existing values before altering column
    await queryRunner.query(`
      ALTER TABLE network_map_nodes
        ALTER COLUMN status DROP DEFAULT
    `);
    await queryRunner.query(`
      ALTER TABLE network_map_nodes
        ALTER COLUMN status TYPE node_status_v2
        USING CASE
          WHEN status::text = 'online'  THEN 'healthy'::node_status_v2
          WHEN status::text = 'offline' THEN 'down'::node_status_v2
          WHEN status::text = 'degraded' THEN 'degraded'::node_status_v2
          WHEN status::text = 'unknown' THEN 'unknown'::node_status_v2
          ELSE 'unknown'::node_status_v2
        END
    `);
    await queryRunner.query(`
      ALTER TABLE network_map_nodes
        ALTER COLUMN status SET DEFAULT 'unknown'
    `);
    await queryRunner.query(`DROP TYPE node_status`);
    await queryRunner.query(`ALTER TYPE node_status_v2 RENAME TO node_status`);

    // ── 3. Expand connection_type enum ───────────────────────────────────
    await queryRunner.query(
      `ALTER TYPE connection_type ADD VALUE IF NOT EXISTS 'dns'`,
    );
    await queryRunner.query(
      `ALTER TYPE connection_type ADD VALUE IF NOT EXISTS 'icmp'`,
    );

    // ── 4. Add new columns to network_map_nodes ──────────────────────────
    await queryRunner.query(`
      ALTER TABLE network_map_nodes
        ADD COLUMN IF NOT EXISTS provider VARCHAR(100),
        ADD COLUMN IF NOT EXISTS is_external BOOLEAN DEFAULT FALSE,
        ADD COLUMN IF NOT EXISTS country_code VARCHAR(10),
        ADD COLUMN IF NOT EXISTS cloud_provider VARCHAR(50),
        ADD COLUMN IF NOT EXISTS asn VARCHAR(20),
        ADD COLUMN IF NOT EXISTS discovered_from VARCHAR(50),
        ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMP WITH TIME ZONE
    `);

    // Index on is_external for filtering external traffic
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_nodes_is_external ON network_map_nodes(is_external)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_nodes_last_seen ON network_map_nodes(last_seen_at)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop new columns
    await queryRunner.query(`
      ALTER TABLE network_map_nodes
        DROP COLUMN IF EXISTS last_seen_at,
        DROP COLUMN IF EXISTS discovered_from,
        DROP COLUMN IF EXISTS asn,
        DROP COLUMN IF EXISTS cloud_provider,
        DROP COLUMN IF EXISTS country_code,
        DROP COLUMN IF EXISTS is_external,
        DROP COLUMN IF EXISTS provider
    `);

    // Revert node_status to original (online/offline/degraded/unknown)
    await queryRunner.query(`
      CREATE TYPE node_status_old AS ENUM ('online', 'offline', 'degraded', 'unknown')
    `);
    await queryRunner.query(`
      ALTER TABLE network_map_nodes
        ALTER COLUMN status DROP DEFAULT
    `);
    await queryRunner.query(`
      ALTER TABLE network_map_nodes
        ALTER COLUMN status TYPE node_status_old
        USING CASE
          WHEN status::text = 'healthy' THEN 'online'::node_status_old
          WHEN status::text = 'down' THEN 'offline'::node_status_old
          WHEN status::text = 'degraded' THEN 'degraded'::node_status_old
          ELSE 'unknown'::node_status_old
        END
    `);
    await queryRunner.query(`
      ALTER TABLE network_map_nodes ALTER COLUMN status SET DEFAULT 'unknown'
    `);
    await queryRunner.query(`DROP TYPE node_status`);
    await queryRunner.query(`ALTER TYPE node_status_old RENAME TO node_status`);
  }
}
