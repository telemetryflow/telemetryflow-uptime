import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableIndex,
  TableForeignKey,
} from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

/**
 * DB SQLite3 Monitoring — sqlite3_databases table
 *
 * Stores metadata for tracked SQLite3 database files.
 */
export class CreateSqlite3Databases1724010000001
  extends BaseMigration
  implements MigrationInterface
{
  name = "CreateSqlite3Databases1724010000001";
  moduleName = "monitoring-db-sqlite3";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Creating sqlite3_databases table...");

    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "sqlite3_databases",
        columns: [
          {
            name: "id",
            type: "uuid",
            isPrimary: true,
            generationStrategy: "uuid",
            default: "uuid_generate_v4()",
          },
          { name: "organization_id", type: "uuid", isNullable: false },
          { name: "workspace_id", type: "uuid", isNullable: true },
          {
            name: "name",
            type: "varchar",
            length: "255",
            isNullable: false,
          },
          {
            name: "file_path",
            type: "varchar",
            length: "1024",
            isNullable: false,
          },
          {
            name: "file_size",
            type: "bigint",
            default: 0,
          },
          {
            name: "journal_mode",
            type: "varchar",
            length: "32",
            default: "'wal'",
          },
          {
            name: "page_count",
            type: "integer",
            default: 0,
          },
          {
            name: "page_size",
            type: "integer",
            default: 4096,
          },
          {
            name: "utilization_pct",
            type: "decimal",
            precision: 5,
            scale: 2,
            default: 0,
          },
          {
            name: "status",
            type: "varchar",
            length: "32",
            default: "'unknown'",
          },
          {
            name: "last_seen_at",
            type: "timestamptz",
            isNullable: true,
          },
          {
            name: "metadata",
            type: "jsonb",
            isNullable: true,
          },
          {
            name: "created_at",
            type: "timestamptz",
            default: "now()",
          },
          {
            name: "updated_at",
            type: "timestamptz",
            default: "now()",
          },
          {
            name: "deleted_at",
            type: "timestamptz",
            isNullable: true,
          },
        ],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "sqlite3_databases",
      new TableIndex({
        name: "IDX_sqlite3_databases_org_id",
        columnNames: ["organization_id"],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "sqlite3_databases",
      new TableIndex({
        name: "IDX_sqlite3_databases_status",
        columnNames: ["status"],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "sqlite3_databases",
      new TableIndex({
        name: "IDX_sqlite3_databases_name",
        columnNames: ["name"],
      }),
    );

    // FK to organizations if table exists
    const hasOrgs = await queryRunner
      .query(
        `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'organizations')`,
      )
      .then((r) => r[0]?.exists);

    if (hasOrgs) {
      await this.createForeignKeyIfNotExists(
        queryRunner,
        "sqlite3_databases",
        new TableForeignKey({
          name: "FK_sqlite3_databases_organization",
          columnNames: ["organization_id"],
          referencedTableName: "organizations",
          referencedColumnNames: ["organization_id"],
          onDelete: "CASCADE",
        }),
      );
    }

    this.log("sqlite3_databases table created successfully");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log("Dropping sqlite3_databases table...");
    await queryRunner.dropTable("sqlite3_databases", true, true, true);
    this.log("sqlite3_databases table dropped");
  }
}
