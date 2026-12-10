import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableIndex,
  TableForeignKey,
} from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

/**
 * DB SQLite3 Monitoring — sqlite3_indexes_catalog table
 *
 * Stores index-level metadata for each tracked SQLite3 database.
 */
export class CreateSqlite3IndexesCatalog1724010000003
  extends BaseMigration
  implements MigrationInterface
{
  name = "CreateSqlite3IndexesCatalog1724010000003";
  moduleName = "monitoring-db-sqlite3";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Creating sqlite3_indexes_catalog table...");

    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "sqlite3_indexes_catalog",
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
            name: "index_name",
            type: "varchar",
            length: "255",
            isNullable: false,
          },
          {
            name: "table_name",
            type: "varchar",
            length: "255",
            isNullable: false,
          },
          {
            name: "is_unique",
            type: "boolean",
            default: false,
          },
          {
            name: "is_primary",
            type: "boolean",
            default: false,
          },
          {
            name: "columns",
            type: "jsonb",
            isNullable: true,
          },
          {
            name: "sql_definition",
            type: "text",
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
        ],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "sqlite3_indexes_catalog",
      new TableIndex({
        name: "IDX_sqlite3_indexes_database_id",
        columnNames: ["database_id"],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "sqlite3_indexes_catalog",
      new TableIndex({
        name: "IDX_sqlite3_indexes_table_name",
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
        "sqlite3_indexes_catalog",
        new TableForeignKey({
          name: "FK_sqlite3_indexes_database",
          columnNames: ["database_id"],
          referencedTableName: "sqlite3_databases",
          referencedColumnNames: ["id"],
          onDelete: "CASCADE",
        }),
      );
    }

    this.log("sqlite3_indexes_catalog table created successfully");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log("Dropping sqlite3_indexes_catalog table...");
    await queryRunner.dropTable("sqlite3_indexes_catalog", true, true, true);
    this.log("sqlite3_indexes_catalog table dropped");
  }
}
