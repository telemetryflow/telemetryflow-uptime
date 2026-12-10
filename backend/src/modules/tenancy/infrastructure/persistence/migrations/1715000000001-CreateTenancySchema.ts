import { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTenancySchema1715000000001 implements MigrationInterface {
  name = 'CreateTenancySchema1715000000001';

  async up(queryRunner: QueryRunner): Promise<void> {
    // regions table — no foreign keys, created first
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "regions" (
        "id"          UUID          NOT NULL DEFAULT gen_random_uuid(),
        "name"        VARCHAR(100)  NOT NULL,
        "code"        VARCHAR(50)   NOT NULL,
        "description" TEXT,
        "is_active"   BOOLEAN       NOT NULL DEFAULT true,
        "created_at"  TIMESTAMP     NOT NULL DEFAULT now(),
        "updated_at"  TIMESTAMP     NOT NULL DEFAULT now(),
        "deleted_at"  TIMESTAMP,
        CONSTRAINT "PK_regions_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_regions_code" UNIQUE ("code")
      )
    `);

    // organizations table — depends on regions
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "organizations" (
        "organization_id" UUID          NOT NULL DEFAULT gen_random_uuid(),
        "name"            VARCHAR(100)  NOT NULL,
        "code"            VARCHAR(50)   NOT NULL,
        "description"     TEXT,
        "domain"          VARCHAR(255),
        "region_id"       UUID          NOT NULL,
        "is_active"       BOOLEAN       NOT NULL DEFAULT true,
        "created_at"      TIMESTAMP     NOT NULL DEFAULT now(),
        "updated_at"      TIMESTAMP     NOT NULL DEFAULT now(),
        "deleted_at"      TIMESTAMP,
        CONSTRAINT "PK_organizations_id" PRIMARY KEY ("organization_id"),
        CONSTRAINT "UQ_organizations_code" UNIQUE ("code"),
        CONSTRAINT "FK_organizations_region_id"
          FOREIGN KEY ("region_id") REFERENCES "regions" ("id")
          ON DELETE RESTRICT ON UPDATE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_organizations_code"
        ON "organizations" ("code")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_organizations_region_id"
        ON "organizations" ("region_id")
    `);

    // workspaces table — depends on organizations
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "workspaces" (
        "workspace_id"    UUID          NOT NULL DEFAULT gen_random_uuid(),
        "name"            VARCHAR(100)  NOT NULL,
        "code"            VARCHAR(50)   NOT NULL,
        "description"     TEXT,
        "organization_id" UUID          NOT NULL,
        "is_active"       BOOLEAN       NOT NULL DEFAULT true,
        "created_at"      TIMESTAMP     NOT NULL DEFAULT now(),
        "updated_at"      TIMESTAMP     NOT NULL DEFAULT now(),
        "deleted_at"      TIMESTAMP,
        CONSTRAINT "PK_workspaces_id" PRIMARY KEY ("workspace_id"),
        CONSTRAINT "UQ_workspaces_code" UNIQUE ("code"),
        CONSTRAINT "FK_workspaces_organization_id"
          FOREIGN KEY ("organization_id") REFERENCES "organizations" ("organization_id")
          ON DELETE RESTRICT ON UPDATE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_workspaces_organization_id"
        ON "workspaces" ("organization_id")
    `);

    // tenants table — depends on workspaces
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "tenants" (
        "tenant_id"    UUID          NOT NULL DEFAULT gen_random_uuid(),
        "name"         VARCHAR(100)  NOT NULL,
        "code"         VARCHAR(50)   NOT NULL,
        "description"  TEXT,
        "workspace_id" UUID          NOT NULL,
        "is_active"    BOOLEAN       NOT NULL DEFAULT true,
        "created_at"   TIMESTAMP     NOT NULL DEFAULT now(),
        "updated_at"   TIMESTAMP     NOT NULL DEFAULT now(),
        "deleted_at"   TIMESTAMP,
        CONSTRAINT "PK_tenants_id" PRIMARY KEY ("tenant_id"),
        CONSTRAINT "UQ_tenants_code" UNIQUE ("code"),
        CONSTRAINT "FK_tenants_workspace_id"
          FOREIGN KEY ("workspace_id") REFERENCES "workspaces" ("workspace_id")
          ON DELETE RESTRICT ON UPDATE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_tenants_workspace_id"
        ON "tenants" ("workspace_id")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_tenants_workspace_id"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "tenants"`);

    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_workspaces_organization_id"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "workspaces"`);

    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_organizations_region_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_organizations_code"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "organizations"`);

    await queryRunner.query(`DROP TABLE IF EXISTS "regions"`);
  }
}
