import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableIndex,
} from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

export class CreateDbCockroachdbInstances17240080000001
  extends BaseMigration
  implements MigrationInterface
{
  name = "CreateDbCockroachdbInstances17240080000001";
  moduleName = "monitoring-db-cockroachdb";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Creating db_cockroachdb_instances table...");

    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "db_cockroachdb_instances",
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
            name: "cluster_id",
            type: "varchar",
            length: "255",
            isNullable: false,
          },
          {
            name: "description",
            type: "text",
            isNullable: true,
          },
          {
            name: "host",
            type: "varchar",
            length: "255",
            isNullable: false,
          },
          {
            name: "sql_port",
            type: "integer",
            default: 26257,
          },
          {
            name: "admin_port",
            type: "integer",
            default: 8080,
          },
          {
            name: "nodes",
            type: "jsonb",
            isNullable: true,
          },
          {
            name: "zone_configs",
            type: "jsonb",
            isNullable: true,
          },
          {
            name: "version",
            type: "varchar",
            length: "50",
            isNullable: true,
          },
          {
            name: "status",
            type: "varchar",
            length: "50",
            default: "'unknown'",
          },
          {
            name: "agent_id",
            type: "uuid",
            isNullable: true,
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
      "db_cockroachdb_instances",
      new TableIndex({
        name: "IDX_crdb_instances_org_id",
        columnNames: ["organization_id"],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "db_cockroachdb_instances",
      new TableIndex({
        name: "IDX_crdb_instances_agent_id",
        columnNames: ["agent_id"],
      }),
    );

    this.log("db_cockroachdb_instances table created successfully");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log("Dropping db_cockroachdb_instances table...");
    await queryRunner.dropTable("db_cockroachdb_instances", true, true, true);
    this.log("db_cockroachdb_instances table dropped");
  }
}
