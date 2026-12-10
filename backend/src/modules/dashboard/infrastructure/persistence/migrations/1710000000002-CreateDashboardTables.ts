import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateDashboardTables1710000000002 implements MigrationInterface {
  name = 'CreateDashboardTables1710000000002';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Create dashboards table
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "dashboards" (
        "id" uuid NOT NULL,
        "organization_id" uuid NOT NULL,
        "workspace_id" uuid,
        "name" varchar(255) NOT NULL,
        "description" text,
        "layout" jsonb NOT NULL DEFAULT '{"type": "grid", "columns": 24}',
        "widgets" jsonb NOT NULL DEFAULT '[]',
        "variables" jsonb NOT NULL DEFAULT '[]',
        "time_range" jsonb NOT NULL DEFAULT '{"from": "now-1h", "to": "now"}',
        "refresh_interval" integer NOT NULL DEFAULT 0,
        "tags" text[] NOT NULL DEFAULT '{}',
        "is_public" boolean NOT NULL DEFAULT false,
        "public_token" varchar(64),
        "is_favorite" boolean NOT NULL DEFAULT false,
        "version" integer NOT NULL DEFAULT 1,
        "created_by" uuid NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_dashboards" PRIMARY KEY ("id")
      )
    `);

    // Create indexes
    await queryRunner.query(`
      CREATE INDEX "IDX_dashboards_organization_id" ON "dashboards" ("organization_id")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_dashboards_workspace_id" ON "dashboards" ("workspace_id")
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_dashboards_organization_name" ON "dashboards" ("organization_id", "name")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_dashboards_organization_favorite" ON "dashboards" ("organization_id", "is_favorite")
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX "IDX_dashboards_public_token" ON "dashboards" ("public_token") WHERE "public_token" IS NOT NULL
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_dashboards_tags" ON "dashboards" USING GIN ("tags")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_dashboards_created_by" ON "dashboards" ("created_by")
    `);

    // Create dashboard_templates table for pre-built templates
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "dashboard_templates" (
        "id" uuid NOT NULL,
        "name" varchar(255) NOT NULL,
        "description" text,
        "category" varchar(100) NOT NULL,
        "thumbnail_url" text,
        "layout" jsonb NOT NULL DEFAULT '{"type": "grid", "columns": 24}',
        "widgets" jsonb NOT NULL DEFAULT '[]',
        "variables" jsonb NOT NULL DEFAULT '[]',
        "time_range" jsonb NOT NULL DEFAULT '{"from": "now-1h", "to": "now"}',
        "tags" text[] NOT NULL DEFAULT '{}',
        "is_built_in" boolean NOT NULL DEFAULT false,
        "organization_id" uuid,
        "created_by" uuid,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_dashboard_templates" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_dashboard_templates_category" ON "dashboard_templates" ("category")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_dashboard_templates_is_built_in" ON "dashboard_templates" ("is_built_in")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_dashboard_templates_organization_id" ON "dashboard_templates" ("organization_id")
    `);

    // Create user_dashboard_preferences table for per-user preferences
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "user_dashboard_preferences" (
        "id" uuid NOT NULL,
        "user_id" uuid NOT NULL,
        "dashboard_id" uuid NOT NULL,
        "is_favorite" boolean NOT NULL DEFAULT false,
        "custom_time_range" jsonb,
        "custom_variables" jsonb,
        "last_viewed_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_user_dashboard_preferences" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_user_dashboard_preferences" UNIQUE ("user_id", "dashboard_id")
      )
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_user_dashboard_preferences_user" ON "user_dashboard_preferences" ("user_id")
    `);

    await queryRunner.query(`
      CREATE INDEX "IDX_user_dashboard_preferences_user_favorite" ON "user_dashboard_preferences" ("user_id", "is_favorite")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Drop user_dashboard_preferences
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_user_dashboard_preferences_user_favorite"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_user_dashboard_preferences_user"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "user_dashboard_preferences"`);

    // Drop dashboard_templates
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_dashboard_templates_organization_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_dashboard_templates_is_built_in"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_dashboard_templates_category"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "dashboard_templates"`);

    // Drop dashboards
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_dashboards_created_by"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_dashboards_tags"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_dashboards_public_token"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_dashboards_organization_favorite"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_dashboards_organization_name"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_dashboards_workspace_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_dashboards_organization_id"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "dashboards"`);
  }
}
