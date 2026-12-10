import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableIndex,
  TableForeignKey,
} from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

/**
 * DB SQLite3 Monitoring — sqlite3_tables_catalog table
 *
 * Stores table-level metadata for each tracked SQLite3 database.
 */
export class CreateSqlite3TablesCatalog1724010000002
  extends BaseMigration
  implements MigrationInterface
{
  name = "CreateSqlite3TablesCatalog1724010000002";
  moduleName = "monitoring-db-sqlite3";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Creating sqlite3_tables_catalog table...");

    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "sqlite3_tables_catalog",
        columns: [
          {
            name: "id",
            type: "uuid",
            isPrimary: true,
            generationStrategy: "uuid",
            default: "uuid_generate_v4()",
          },
          {
            name: "database_id",
            type: "uuid",
            isNullable: false,
          },
          {
            name: "table_name",
            type: "varchar",
            length: "255",
            isNullable: false,
          },
          {
            name: "table_type",
            type: "varchar",
            length: "64",
            default: "'table'",
          },
          {
            name: "sql_definition",
            type: "text",
            isNullable: true,
          },
          {
            name: "row_count",
            type: "bigint",
            default: 0,
          },
          {
            name: "column_count",
            type: "integer",
            default: 0,
          },
          {
            name: "index_count",
            type: "integer",
            default: 0,
          },
          {
            name: "without_rowid",
            type: "boolean",
            default: false,
          },
          {
            name: "strict_mode",
            type: "boolean",
            default: false,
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
        ],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "sqlite3_tables_catalog",
      new TableIndex({
        name: "IDX_sqlite3_tables_database_id",
        columnNames: ["database_id"],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "sqlite3_tables_catalog",
      new TableIndex({
        name: "IDX_sqlite3_tables_table_name",
        columnNames: ["table_name"],
      }),
    );

    // FK to sqlite3_databases
    const hasDbs = await queryRunner
      .query(
        `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'sqlite3_databases')`,
      )
      .then((r) => r[0]?.exists);

    if (hasDbs) {
      await this.createForeignKeyIfNotExists(
        queryRunner,
        "sqlite3_tables_catalog",
        new TableForeignKey({
          name: "FK_sqlite3_tables_database",
          columnNames: ["database_id"],
          referencedTableName: "sqlite3_databases",
          referencedColumnNames: ["id"],
          onDelete: "CASCADE",
        }),
      );
    }

    this.log("sqlite3_tables_catalog table created successfully");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log("Dropping sqlite3_tables_catalog table...");
    await queryRunner.dropTable("sqlite3_tables_catalog", true, true, true);
    this.log("sqlite3_tables_catalog table dropped");
  }
}
