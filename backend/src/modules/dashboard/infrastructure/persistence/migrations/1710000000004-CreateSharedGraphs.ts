import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateSharedGraphs1710000000004 implements MigrationInterface {
  name = "CreateSharedGraphs1710000000004";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "shared_graphs" (
        "id"               uuid          NOT NULL,
        "organization_id"  uuid          NOT NULL,
        "workspace_id"     uuid,
        "graph_id"         varchar(32)   NOT NULL,
        "title"            varchar(255)  NOT NULL,
        "is_public"        boolean       NOT NULL DEFAULT false,
        "public_token"     varchar(64),
        "short_code"       varchar(12),
        "expires_at"       timestamptz,
        "default_queries"  jsonb         NOT NULL DEFAULT '[]',
        "created_by"       uuid          NOT NULL,
        "created_at"       timestamptz   NOT NULL DEFAULT now(),
        "updated_at"       timestamptz   NOT NULL DEFAULT now(),
        CONSTRAINT "PK_shared_graphs" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_shared_graphs_org_graph"
        ON "shared_graphs" ("organization_id", "graph_id")
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_shared_graphs_token"
        ON "shared_graphs" ("public_token")
        WHERE "public_token" IS NOT NULL
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_shared_graphs_short_code"
        ON "shared_graphs" ("short_code")
        WHERE "short_code" IS NOT NULL
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_shared_graphs_org"
        ON "shared_graphs" ("organization_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "shared_graphs"`);
  }
}
