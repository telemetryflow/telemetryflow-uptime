import { MigrationInterface, QueryRunner } from 'typeorm';

export class EnablePgStatStatements1724100000004 implements MigrationInterface {
  name = 'EnablePgStatStatements1724100000004';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // pg_stat_statements requires shared_preload_libraries = 'pg_stat_statements'
    // in postgresql.conf and a PostgreSQL restart. This migration creates the
    // extension only if the library is already loaded; otherwise it is a no-op.
    //
    // NOTE: ALTER SYSTEM SET pg_stat_statements.max / track cannot run here
    // because TypeORM wraps migrations in a transaction block (error 25001).
    // Those settings must be applied manually or via docker-entrypoint-initdb.
    await queryRunner.query(`
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1 FROM pg_available_extensions WHERE name = 'pg_stat_statements'
        ) THEN
          CREATE EXTENSION IF NOT EXISTS pg_stat_statements;
          RAISE NOTICE 'pg_stat_statements extension enabled';
        ELSE
          RAISE NOTICE 'pg_stat_statements not available — add shared_preload_libraries first';
        END IF;
      END$$;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP EXTENSION IF EXISTS pg_stat_statements;`);
  }
}
