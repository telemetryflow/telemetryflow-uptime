import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Migration: Add api_key_id to kubernetes_clusters
 *
 * Adds a nullable FK column `api_key_id` to bind a cluster to a specific
 * API Key used by the TFO Agent for ingestion authentication.
 *
 * Design:
 *   - nullable → clusters registered before this migration remain valid
 *   - no hard FK constraint → API key can be deleted without cascading cluster deletion
 *   - index on (organization_id, api_key_id) for efficient reverse lookups
 *     (e.g. "which clusters use this API key?")
 */
export class AddApiKeyIdToK8sClusters1711000000024 implements MigrationInterface {
  name = "AddApiKeyIdToK8sClusters1711000000024";

  async up(queryRunner: QueryRunner): Promise<void> {
    // Add nullable api_key_id column (UUID, no FK constraint to allow key deletion)
    await queryRunner.query(`
      ALTER TABLE kubernetes_clusters
      ADD COLUMN IF NOT EXISTS api_key_id UUID NULL
    `);

    // Index for reverse lookup: "which clusters are bound to this API key?"
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_k8s_clusters_api_key_id
      ON kubernetes_clusters (organization_id, api_key_id)
      WHERE api_key_id IS NOT NULL AND deleted_at IS NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS idx_k8s_clusters_api_key_id`,
    );
    await queryRunner.query(`
      ALTER TABLE kubernetes_clusters DROP COLUMN IF EXISTS api_key_id
    `);
  }
}
