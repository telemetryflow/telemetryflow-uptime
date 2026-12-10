import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableIndex,
  TableForeignKey,
} from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

export class CreateAtlasCollectionSchedules1724003000003
  extends BaseMigration
  implements MigrationInterface
{
  name = "CreateAtlasCollectionSchedules1724003000003";
  moduleName = "monitoring-db-mongodb-atlas";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Creating atlas_collection_schedules table...");

    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "atlas_collection_schedules",
        columns: [
          { name: "id", type: "uuid", isPrimary: true, generationStrategy: "uuid", default: "uuid_generate_v4()" },
          { name: "connection_id", type: "uuid", isNullable: false },
          { name: "collection_type", type: "varchar", length: "50", isNullable: false },
          { name: "interval_seconds", type: "integer", default: 60 },
          { name: "is_active", type: "boolean", default: true },
          { name: "last_run_at", type: "timestamptz", isNullable: true },
          { name: "next_run_at", type: "timestamptz", isNullable: true },
          { name: "last_error", type: "text", isNullable: true },
          { name: "error_count", type: "integer", default: 0 },
          { name: "created_at", type: "timestamptz", default: "now()" },
          { name: "updated_at", type: "timestamptz", default: "now()" },
        ],
        uniques: [
          { name: "UQ_atlas_schedules_connection_type", columnNames: ["connection_id", "collection_type"] },
        ],
      }),
    );

    await this.createIndexIfNotExists(queryRunner, "atlas_collection_schedules", new TableIndex({
      name: "IDX_atlas_schedules_connection_id", columnNames: ["connection_id"],
    }));

    await this.createForeignKeyIfNotExists(queryRunner, "atlas_collection_schedules", new TableForeignKey({
      name: "FK_atlas_schedules_connection",
      columnNames: ["connection_id"],
      referencedTableName: "atlas_connections",
      referencedColumnNames: ["id"],
      onDelete: "CASCADE",
    }));

    this.log("atlas_collection_schedules table created");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log("Dropping atlas_collection_schedules table...");
    await queryRunner.dropTable("atlas_collection_schedules", true, true, true);
    this.log("atlas_collection_schedules table dropped");
  }
}
