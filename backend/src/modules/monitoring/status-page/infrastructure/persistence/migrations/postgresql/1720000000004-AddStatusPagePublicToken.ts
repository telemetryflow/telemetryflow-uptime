import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Add an unguessable `public_token` (UUID) to status_pages so a public page can
 * be shared via a secure, non-enumerable URL (`/public/status/t/:token`)
 * instead of only its human-guessable slug.
 *
 * - Nullable + UNIQUE (partial, non-null) so existing rows are untouched until
 *   backfilled and two pages can never collide on a token.
 * - Backfill: every EXISTING page (public or not) gets a token generated via
 *   pgcrypto `gen_random_uuid()`, so the secure link is available immediately
 *   and a page toggled public later already has one. New pages should set it at
 *   create time (application default) — this column is the storage, not the
 *   generation policy.
 */
export class AddStatusPagePublicToken1720000000004 implements MigrationInterface {
  name = 'AddStatusPagePublicToken1720000000004';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // pgcrypto provides gen_random_uuid(); safe no-op if already enabled.
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS pgcrypto`);

    // DEFAULT gen_random_uuid() does double duty:
    //  - new INSERTs automatically receive a token (no domain/app plumbing), and
    //  - because gen_random_uuid() is VOLATILE, ADD COLUMN evaluates it per
    //    existing row, backfilling every current page with a distinct token.
    await queryRunner.query(`
      ALTER TABLE status_pages
      ADD COLUMN IF NOT EXISTS public_token uuid DEFAULT gen_random_uuid()
    `);

    // Safety backfill for any row that somehow still lacks a token
    // (idempotent — a no-op on a fresh ADD COLUMN above).
    await queryRunner.query(`
      UPDATE status_pages
      SET public_token = gen_random_uuid()
      WHERE public_token IS NULL
    `);

    // Unique index over non-null tokens (partial) — enforces uniqueness without
    // forcing NOT NULL on legacy/soft-deleted rows.
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_status_pages_public_token
      ON status_pages (public_token)
      WHERE public_token IS NOT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS idx_status_pages_public_token`);
    await queryRunner.query(`
      ALTER TABLE status_pages
      DROP COLUMN IF EXISTS public_token
    `);
  }
}
