import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableIndex,
  TableForeignKey,
} from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

export class CreateAgentHealthChecksTable1711000000002
  extends BaseMigration
  implements MigrationInterface
{
  name = "CreateAgentHealthChecksTable1711000000002";
  moduleName = "monitoring-agent";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Creating agent_health_checks table...");

    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "agent_health_checks",
        columns: [
          {
            name: "id",
            type: "uuid",
            isPrimary: true,
            generationStrategy: "uuid",
            default: "uuid_generate_v4()",
          },
          {
            name: "agent_id",
            type: "uuid",
            isNullable: false,
          },
          {
            name: "status",
            type: "varchar",
            length: "20",
            isNullable: false,
          },
          {
            name: "response_time_ms",
            type: "integer",
            isNullable: true,
          },
          {
            name: "error_message",
            type: "text",
            isNullable: true,
          },
          {
            name: "metrics",
            type: "jsonb",
            default: "'{}'",
          },
          {
            name: "checked_at",
            type: "timestamp",
            default: "CURRENT_TIMESTAMP",
          },
        ],
      }),
    );

    // Create indexes
    await this.createIndexIfNotExists(
      queryRunner,
      "agent_health_checks",
      new TableIndex({
        name: "IDX_agent_health_checks_agent_checked",
        columnNames: ["agent_id", "checked_at"],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "agent_health_checks",
      new TableIndex({
        name: "IDX_agent_health_checks_status_checked",
        columnNames: ["status", "checked_at"],
      }),
    );

    // Create foreign key to agents table
    await this.createForeignKeyIfNotExists(
      queryRunner,
      "agent_health_checks",
      new TableForeignKey({
        name: "FK_agent_health_checks_agent",
        columnNames: ["agent_id"],
        referencedTableName: "agents",
        referencedColumnNames: ["id"],
        onDelete: "CASCADE",
      }),
    );

    this.log("Agent health checks table created successfully");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log("Dropping agent_health_checks table...");
    await queryRunner.dropTable("agent_health_checks", true, true, true);
    this.log("Agent health checks table dropped");
  }
}
