import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateDatabaseInstancesTable1724200000001 implements MigrationInterface {
  name = "CreateDatabaseInstancesTable1724200000001";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Check if table was already created by db-inventory module
    const tableExists = await queryRunner
      .query(
        `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'database_instances')`,
      )
      .then((r) => r[0]?.exists);

    if (tableExists) {
      // Add MySQL-specific columns if they don't exist
      const columnsToAdd = [
        { name: "username", col: "VARCHAR(255) NOT NULL DEFAULT 'root'" },
        { name: "encrypted_password", col: "TEXT" },
        { name: "tls_enabled", col: "BOOLEAN DEFAULT false" },
        { name: "flavor", col: "VARCHAR(50)" },
        { name: "tags", col: "JSONB DEFAULT '{}'" },
        { name: "collection_interval_seconds", col: "INTEGER DEFAULT 15" },
        { name: "query_analytics_enabled", col: "BOOLEAN DEFAULT true" },
        { name: "schema_monitoring_enabled", col: "BOOLEAN DEFAULT true" },
        { name: "include_databases", col: "TEXT[] DEFAULT '{}'" },
        { name: "exclude_databases", col: "TEXT[] DEFAULT '{}'" },
      ];

      for (const { name, col } of columnsToAdd) {
        const colExists = await queryRunner
          .query(
            `SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'database_instances' AND column_name = '${name}')`,
          )
          .then((r) => r[0]?.exists);

        if (!colExists) {
          await queryRunner.query(
            `ALTER TABLE database_instances ADD COLUMN IF NOT EXISTS ${name} ${col}`,
          );
        }
      }
    } else {
      await queryRunner.query(`
        CREATE TABLE IF NOT EXISTS database_instances (
          id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
          name VARCHAR(255) NOT NULL,
          display_name VARCHAR(255),
          type VARCHAR(50) NOT NULL,
          host VARCHAR(500) NOT NULL,
          port INTEGER NOT NULL,
          username VARCHAR(255) NOT NULL DEFAULT 'root',
          encrypted_password TEXT,
          database_name VARCHAR(255),
          tls_enabled BOOLEAN DEFAULT false,
          version VARCHAR(50),
          flavor VARCHAR(50),
          status VARCHAR(20) DEFAULT 'unknown',
          last_seen_at TIMESTAMPTZ,
          tags JSONB DEFAULT '{}',
          collection_interval_seconds INTEGER DEFAULT 15,
          query_analytics_enabled BOOLEAN DEFAULT true,
          schema_monitoring_enabled BOOLEAN DEFAULT true,
          include_databases TEXT[] DEFAULT '{}',
          exclude_databases TEXT[] DEFAULT '{}',
          organization_id UUID NOT NULL,
          workspace_id UUID,
          tenant_id UUID,
          created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
          deleted_at TIMESTAMPTZ,
          CONSTRAINT uq_db_instance_host_port UNIQUE (organization_id, host, port, database_name)
        )
      `);
    }

    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_db_instances_org_status ON database_instances(organization_id, status)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_db_instances_org_type ON database_instances(organization_id, type)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_db_instances_last_seen ON database_instances(last_seen_at)`,
    );

    // GIN index on tags — only if tags column exists
    const tagsExists = await queryRunner
      .query(
        `SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'database_instances' AND column_name = 'tags')`,
      )
      .then((r) => r[0]?.exists);

    if (tagsExists) {
      await queryRunner.query(
        `CREATE INDEX IF NOT EXISTS idx_db_instances_tags ON database_instances USING gin(tags)`,
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS database_instances`);
  }
}
