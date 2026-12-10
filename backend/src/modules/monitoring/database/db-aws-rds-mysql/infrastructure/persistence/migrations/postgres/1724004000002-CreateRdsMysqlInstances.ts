import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableIndex,
  TableForeignKey,
} from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

export class CreateRdsMysqlInstances1724004000002
  extends BaseMigration
  implements MigrationInterface
{
  name = "CreateRdsMysqlInstances1724004000002";
  moduleName = "monitoring-db-aws-rds-mysql";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Creating db_monitoring_rds_mysql_instances table...");

    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "db_monitoring_rds_mysql_instances",
        columns: [
          { name: "id", type: "uuid", isPrimary: true, generationStrategy: "uuid", default: "uuid_generate_v4()" },
          { name: "organization_id", type: "uuid", isNullable: false },
          { name: "workspace_id", type: "uuid", isNullable: true },
          { name: "credential_id", type: "uuid", isNullable: false },
          { name: "db_instance_identifier", type: "varchar", length: "255", isNullable: false },
          { name: "display_name", type: "varchar", length: "255", isNullable: true },
          { name: "engine", type: "varchar", length: "50", isNullable: false },
          { name: "engine_version", type: "varchar", length: "50", isNullable: true },
          { name: "db_instance_class", type: "varchar", length: "100", isNullable: true },
          { name: "storage_type", type: "varchar", length: "50", isNullable: true },
          { name: "allocated_storage", type: "integer", isNullable: true },
          { name: "max_allocated_storage", type: "integer", isNullable: true },
          { name: "storage_encrypted", type: "boolean", default: false },
          { name: "multi_az", type: "boolean", default: false },
          { name: "availability_zone", type: "varchar", length: "50", isNullable: true },
          { name: "endpoint_address", type: "varchar", length: "512", isNullable: true },
          { name: "endpoint_port", type: "integer", isNullable: true },
          { name: "vpc_id", type: "varchar", length: "100", isNullable: true },
          { name: "subnet_group", type: "varchar", length: "255", isNullable: true },
          { name: "parameter_group", type: "varchar", length: "255", isNullable: true },
          { name: "db_status", type: "varchar", length: "50", isNullable: true },
          { name: "performance_insights_enabled", type: "boolean", default: false },
          { name: "enhanced_monitoring_enabled", type: "boolean", default: false },
          { name: "enhanced_monitoring_interval", type: "integer", isNullable: true },
          { name: "is_read_replica", type: "boolean", default: false },
          { name: "source_db_identifier", type: "varchar", length: "255", isNullable: true },
          { name: "read_replica_identifiers", type: "jsonb", default: "'[]'" },
          { name: "backup_retention_period", type: "integer", isNullable: true },
          { name: "preferred_backup_window", type: "varchar", length: "50", isNullable: true },
          { name: "preferred_maintenance_window", type: "varchar", length: "50", isNullable: true },
          { name: "pending_modified_values", type: "jsonb", isNullable: true },
          { name: "agent_connection_id", type: "uuid", isNullable: true },
          { name: "collection_enabled", type: "boolean", default: true },
          { name: "last_metadata_refresh_at", type: "timestamptz", isNullable: true },
          { name: "created_at", type: "timestamptz", default: "now()" },
          { name: "updated_at", type: "timestamptz", default: "now()" },
          { name: "deleted_at", type: "timestamptz", isNullable: true },
        ],
        uniques: [
          { name: "UQ_rds_mysql_org_cred_identifier", columnNames: ["organization_id", "credential_id", "db_instance_identifier"] },
        ],
      }),
    );

    const indexes = [
      { name: "IDX_rds_mysql_org_id", column: "organization_id" },
      { name: "IDX_rds_mysql_credential_id", column: "credential_id" },
      { name: "IDX_rds_mysql_engine", column: "engine" },
      { name: "IDX_rds_mysql_status", column: "db_status" },
    ];

    for (const idx of indexes) {
      await this.createIndexIfNotExists(queryRunner, "db_monitoring_rds_mysql_instances", new TableIndex({
        name: idx.name, columnNames: [idx.column],
      }));
    }

    await this.createForeignKeyIfNotExists(queryRunner, "db_monitoring_rds_mysql_instances", new TableForeignKey({
      name: "FK_rds_mysql_credential",
      columnNames: ["credential_id"],
      referencedTableName: "db_monitoring_aws_credentials",
      referencedColumnNames: ["id"],
      onDelete: "CASCADE",
    }));

    this.log("db_monitoring_rds_mysql_instances table created");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable("db_monitoring_rds_mysql_instances", true, true, true);
  }
}
