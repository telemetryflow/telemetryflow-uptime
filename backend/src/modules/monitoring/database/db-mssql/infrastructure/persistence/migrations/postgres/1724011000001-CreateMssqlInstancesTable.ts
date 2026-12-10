import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableIndex,
} from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

export class CreateMssqlInstances1724011000001
  extends BaseMigration
  implements MigrationInterface
{
  name = "CreateMssqlInstances1724011000001";
  moduleName = "monitoring-db-mssql";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Creating mssql_instances table...");

    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "mssql_instances",
        columns: [
          {
            name: "id",
            type: "uuid",
            isPrimary: true,
            generationStrategy: "uuid",
            default: "uuid_generate_v4()",
          },
          { name: "name", type: "varchar", length: "255", isNullable: false },
          { name: "display_name", type: "varchar", length: "255", isNullable: true },
          { name: "host", type: "varchar", length: "500", isNullable: false },
          { name: "port", type: "int", default: 1433 },
          { name: "instance_name", type: "varchar", length: "255", isNullable: true },
          {
            name: "auth_type",
            type: "enum",
            enum: ["sql_server", "windows_ntlm", "windows_kerberos"],
            default: "'sql_server'",
          },
          { name: "username", type: "varchar", length: "255", isNullable: true },
          { name: "encrypted_password", type: "text", isNullable: true },
          { name: "domain", type: "varchar", length: "255", isNullable: true },
          { name: "database_name", type: "varchar", length: "255", default: "'master'" },
          { name: "encrypt", type: "boolean", default: true },
          { name: "trust_server_certificate", type: "boolean", default: false },
          { name: "edition", type: "varchar", length: "255", isNullable: true },
          { name: "product_version", type: "varchar", length: "50", isNullable: true },
          { name: "engine_edition", type: "int", isNullable: true },
          {
            name: "status",
            type: "enum",
            enum: ["online", "offline", "degraded", "unknown"],
            default: "'unknown'",
          },
          { name: "last_seen_at", type: "timestamptz", isNullable: true },
          { name: "tags", type: "jsonb", default: "'{}'" },
          { name: "collection_interval_seconds", type: "int", default: 10 },
          { name: "query_analytics_enabled", type: "boolean", default: true },
          { name: "index_monitoring_enabled", type: "boolean", default: true },
          { name: "ag_monitoring_enabled", type: "boolean", default: true },
          { name: "include_databases", type: "text", isArray: true, isNullable: true },
          { name: "exclude_databases", type: "text", isArray: true, isNullable: true },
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
      "mssql_instances",
      new TableIndex({
        name: "IDX_mssql_instances_org_status",
        columnNames: ["organization_id", "status"],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "mssql_instances",
      new TableIndex({
        name: "IDX_mssql_instances_org_host_port",
        columnNames: ["organization_id", "host", "port", "instance_name"],
        isUnique: true,
      }),
    );

    this.log("mssql_instances table created successfully");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log("Dropping mssql_instances table...");
    await queryRunner.dropTable("mssql_instances", true, true, true);
    this.log("mssql_instances table dropped");
  }
}
