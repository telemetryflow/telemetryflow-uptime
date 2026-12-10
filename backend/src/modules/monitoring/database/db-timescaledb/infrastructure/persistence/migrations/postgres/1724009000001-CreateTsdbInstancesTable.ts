import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableIndex,
  TableForeignKey,
} from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

export class CreateTsdbInstances1724009000001
  extends BaseMigration
  implements MigrationInterface
{
  name = "CreateTsdbInstances1724009000001";
  moduleName = "monitoring-db-timescaledb";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Creating tsdb_instances table...");

    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "tsdb_instances",
        columns: [
          {
            name: "id",
            type: "uuid",
            isPrimary: true,
            generationStrategy: "uuid",
            default: "uuid_generate_v4()",
          },
          { name: "name", type: "varchar", length: "255", isNullable: false },
          { name: "host", type: "varchar", length: "255", isNullable: false },
          { name: "port", type: "integer", default: 5432 },
          { name: "database_name", type: "varchar", length: "255", isNullable: false },
          { name: "pg_version", type: "varchar", length: "50", isNullable: true },
          { name: "tsdb_version", type: "varchar", length: "50", isNullable: true },
          {
            name: "status",
            type: "enum",
            enum: ["healthy", "warning", "critical", "unknown", "offline"],
            default: "'unknown'",
          },
          { name: "is_distributed", type: "boolean", default: false },
          {
            name: "last_seen_at",
            type: "timestamptz",
            isNullable: true,
          },
          { name: "tags", type: "jsonb", default: "'{}'" },
          { name: "organization_id", type: "uuid", isNullable: false },
          { name: "workspace_id", type: "uuid", isNullable: true },
          { name: "tenant_id", type: "uuid", isNullable: true },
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
      "tsdb_instances",
      new TableIndex({
        name: "IDX_tsdb_instances_org_id",
        columnNames: ["organization_id"],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "tsdb_instances",
      new TableIndex({
        name: "IDX_tsdb_instances_status",
        columnNames: ["status"],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "tsdb_instances",
      new TableIndex({
        name: "IDX_tsdb_instances_deleted_at",
        columnNames: ["deleted_at"],
      }),
    );

    this.log("tsdb_instances table created successfully");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log("Dropping tsdb_instances table...");
    await queryRunner.dropTable("tsdb_instances", true, true, true);
    this.log("tsdb_instances table dropped");
  }
}
