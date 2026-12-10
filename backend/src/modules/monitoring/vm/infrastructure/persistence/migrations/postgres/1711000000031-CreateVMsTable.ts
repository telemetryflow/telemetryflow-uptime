import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableIndex,
  TableForeignKey,
} from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

export class CreateVMsTable1711000000031
  extends BaseMigration
  implements MigrationInterface
{
  name = "CreateVMsTable1711000000031";
  moduleName = "monitoring-vm";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Creating virtual_machines table...");

    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "virtual_machines",
        columns: [
          {
            name: "id",
            type: "uuid",
            isPrimary: true,
            generationStrategy: "uuid",
            default: "uuid_generate_v4()",
          },
          { name: "name", type: "varchar", length: "255", isNullable: false },
          {
            name: "display_name",
            type: "varchar",
            length: "255",
            isNullable: true,
          },
          {
            name: "hostname",
            type: "varchar",
            length: "255",
            isNullable: true,
          },
          { name: "ip_addresses", type: "jsonb", default: "'[]'" },
          {
            name: "provider",
            type: "varchar",
            length: "50",
            isNullable: false,
          },
          {
            name: "instance_type",
            type: "varchar",
            length: "100",
            isNullable: true,
          },
          { name: "region", type: "varchar", length: "50", isNullable: true },
          { name: "zone", type: "varchar", length: "50", isNullable: true },
          {
            name: "status",
            type: "varchar",
            length: "20",
            default: "'unknown'",
          },
          { name: "os_type", type: "varchar", length: "50", isNullable: false },
          { name: "os_name", type: "varchar", length: "255", isNullable: true },
          {
            name: "os_version",
            type: "varchar",
            length: "100",
            isNullable: true,
          },
          { name: "cpu_cores", type: "integer", isNullable: true },
          {
            name: "memory_gb",
            type: "decimal",
            precision: 10,
            scale: 2,
            isNullable: true,
          },
          {
            name: "disk_gb",
            type: "decimal",
            precision: 10,
            scale: 2,
            isNullable: true,
          },
          { name: "agent_id", type: "uuid", isNullable: true },
          { name: "labels", type: "jsonb", default: "'{}'" },
          { name: "tags", type: "jsonb", default: "'{}'" },
          { name: "organization_id", type: "uuid", isNullable: false },
          { name: "workspace_id", type: "uuid", isNullable: true },
          { name: "tenant_id", type: "uuid", isNullable: true },
          { name: "last_seen", type: "timestamp", isNullable: true },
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
          { name: "deleted_at", type: "timestamp", isNullable: true },
        ],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "virtual_machines",
      new TableIndex({
        name: "IDX_vms_org_deleted",
        columnNames: ["organization_id", "deleted_at"],
      }),
    );
    await this.createIndexIfNotExists(
      queryRunner,
      "virtual_machines",
      new TableIndex({
        name: "IDX_vms_name_org_deleted",
        columnNames: ["name", "organization_id", "deleted_at"],
      }),
    );
    await this.createIndexIfNotExists(
      queryRunner,
      "virtual_machines",
      new TableIndex({
        name: "IDX_vms_provider_org_deleted",
        columnNames: ["provider", "organization_id", "deleted_at"],
      }),
    );
    await this.createIndexIfNotExists(
      queryRunner,
      "virtual_machines",
      new TableIndex({
        name: "IDX_vms_status_org_deleted",
        columnNames: ["status", "organization_id", "deleted_at"],
      }),
    );

    await this.createForeignKeyIfNotExists(
      queryRunner,
      "virtual_machines",
      new TableForeignKey({
        name: "FK_vms_organization",
        columnNames: ["organization_id"],
        referencedTableName: "organizations",
        referencedColumnNames: ["organization_id"],
        onDelete: "CASCADE",
      }),
    );

    this.log("Virtual machines table created successfully");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log("Dropping virtual_machines table...");
    await queryRunner.dropTable("virtual_machines", true, true, true);
    this.log("Virtual machines table dropped");
  }
}
