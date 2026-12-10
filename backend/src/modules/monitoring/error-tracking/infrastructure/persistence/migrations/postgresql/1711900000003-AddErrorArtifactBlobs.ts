import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Error Tracking Migration: error_artifact_blobs
 * Timestamp: 1711900000003 (Monitoring range 1711*, error-tracking sub-range 17119*)
 *
 * Stores the actual source-map / debug-artifact body (spec §14.2). `error_artifacts`
 * keeps the metadata (kind/name/debug_id/size/storage_key); this table holds the
 * gzipped bytes, 1:1 with an artifact row.
 *
 * STORAGE NOTE: the production target for artifact bodies is object storage
 * (S3/MinIO), addressed by `error_artifacts.storage_key`. This repo has no object
 * store wired, so Phase-2 persists the body in PostgreSQL (BYTEA). The
 * `storage_key` column is kept as the logical key so the backend can be switched
 * to S3/MinIO later without an API change.
 */
export class AddErrorArtifactBlobs1711900000003 implements MigrationInterface {
  name = "AddErrorArtifactBlobs1711900000003";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE error_artifact_blobs (
        artifact_id      UUID PRIMARY KEY REFERENCES error_artifacts(id) ON DELETE CASCADE,
        content          BYTEA NOT NULL,
        content_encoding TEXT NOT NULL DEFAULT 'gzip',
        created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS error_artifact_blobs`);
  }
}
