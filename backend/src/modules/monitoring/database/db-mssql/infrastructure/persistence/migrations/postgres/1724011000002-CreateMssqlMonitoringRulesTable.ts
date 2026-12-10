import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableIndex,
  TableForeignKey,
} from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

export class CreateMssqlMonitoringRules1724011000002
  extends BaseMigration
  implements MigrationInterface
{
  name = "CreateMssqlMonitoringRules1724011000002";
  moduleName = "monitoring-db-mssql";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Creating mssql_monitoring_rules table...");

    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "mssql_monitoring_rules",
        columns: [
          {
            name: "id",
            type: "uuid",
            isPrimary: true,
            generationStrategy: "uuid",
            default: "uuid_generate_v4()",
          },
          { name: "instance_id", type: "uuid", isNullable: false },
          { name: "metric_name", type: "varchar", length: "255", isNullable: false },
          {
            name: "operator",
            type: "enum",
            enum: ["gt", "gte", "lt", "lte", "eq"],
            isNullable: false,
          },
          { name: "threshold", type: "float", isNullable: false },
          { name: "duration_seconds", type: "int", default: 60 },
          {
            name: "severity",
            type: "enum",
            enum: ["info", "warning", "critical"],
            isNullable: false,
          },
          { name: "enabled", type: "boolean", default: true },
          { name: "notification_channel_ids", type: "uuid", isArray: true, default: "'{}'" },
          { name: "cooldown_seconds", type: "int", default: 300 },
          { name: "organization_id", type: "uuid", isNullable: false },
          { name: "workspace_id", type: "uuid", isNullable: true },
          { name: "tenant_id", type: "uuid", isNullable: true },
          { name: "created_at", type: "timestamptz", default: "now()" },
          { name: "updated_at", type: "timestamptz", default: "now()" },
          { name: "deleted_at", type: "timestamptz", isNullable: true },
        ],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "mssql_monitoring_rules",
      new TableIndex({
        name: "IDX_mssql_rules_instance_enabled",
        columnNames: ["instance_id", "enabled"],
      }),
    );

    await this.createForeignKeyIfNotExists(
      queryRunner,
      "mssql_monitoring_rules",
      new TableForeignKey({
        name: "FK_mssql_rules_instance",
        columnNames: ["instance_id"],
        referencedTableName: "mssql_instances",
        referencedColumnNames: ["id"],
        onDelete: "CASCADE",
      }),
    );

    this.log("mssql_monitoring_rules table created successfully");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log("Dropping mssql_monitoring_rules table...");
    await queryRunner.dropTable("mssql_monitoring_rules", true, true, true);
    this.log("mssql_monitoring_rules table dropped");
  }
}
