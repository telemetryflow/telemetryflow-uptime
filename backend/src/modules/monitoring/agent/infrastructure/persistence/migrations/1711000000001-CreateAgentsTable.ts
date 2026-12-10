import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableIndex,
  TableForeignKey,
} from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

export class CreateAgentsTable1711000000001
  extends BaseMigration
  implements MigrationInterface
{
  name = "CreateAgentsTable1711000000001";
  moduleName = "monitoring-agent";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Creating agents table...");

    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "agents",
        columns: [
          {
            name: "id",
            type: "uuid",
            isPrimary: true,
            generationStrategy: "uuid",
            default: "uuid_generate_v4()",
          },
          {
            name: "name",
            type: "varchar",
            length: "255",
            isNullable: false,
          },
          {
            name: "type",
            type: "varchar",
            length: "50",
            isNullable: false,
          },
          {
            name: "host",
            type: "varchar",
            length: "255",
            isNullable: false,
          },
          {
            name: "port",
            type: "integer",
            isNullable: true,
          },
          {
            name: "status",
            type: "varchar",
            length: "20",
            default: "'unknown'",
          },
          {
            name: "version",
            type: "varchar",
            length: "50",
            isNullable: true,
          },
          {
            name: "labels",
            type: "jsonb",
            default: "'{}'",
          },
          {
            name: "config",
            type: "jsonb",
            default: "'{}'",
          },
          {
            name: "last_heartbeat",
            type: "timestamp",
            isNullable: true,
          },
          {
            name: "organization_id",
            type: "uuid",
            isNullable: false,
          },
          {
            name: "workspace_id",
            type: "uuid",
            isNullable: true,
          },
          {
            name: "tenant_id",
            type: "uuid",
            isNullable: true,
          },
          {
            name: "created_at",
            type: "timestamp",
            default: "CURRENT_TIMESTAMP",
          },
          {
            name: "updated_at",
            type: "timestamp",
            default: "CURRENT_TIMESTAMP",
          },
          {
            name: "deleted_at",
            type: "timestamp",
            isNullable: true,
          },
        ],
      }),
    );

    // Create indexes
    await this.createIndexIfNotExists(
      queryRunner,
      "agents",
      new TableIndex({
        name: "IDX_agents_organization_deleted",
        columnNames: ["organization_id", "deleted_at"],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "agents",
      new TableIndex({
        name: "IDX_agents_name_organization_deleted",
        columnNames: ["name", "organization_id", "deleted_at"],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "agents",
      new TableIndex({
        name: "IDX_agents_host_organization_deleted",
        columnNames: ["host", "organization_id", "deleted_at"],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "agents",
      new TableIndex({
        name: "IDX_agents_type_organization_deleted",
        columnNames: ["type", "organization_id", "deleted_at"],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "agents",
      new TableIndex({
        name: "IDX_agents_status_organization_deleted",
        columnNames: ["status", "organization_id", "deleted_at"],
      }),
    );

    // Create foreign key to organizations table
    await this.createForeignKeyIfNotExists(
      queryRunner,
      "agents",
      new TableForeignKey({
        name: "FK_agents_organization",
        columnNames: ["organization_id"],
        referencedTableName: "organizations",
        referencedColumnNames: ["organization_id"],
        onDelete: "CASCADE",
      }),
    );

    this.log("Agents table created successfully");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log("Dropping agents table...");
    await queryRunner.dropTable("agents", true, true, true);
    this.log("Agents table dropped");
  }
}
