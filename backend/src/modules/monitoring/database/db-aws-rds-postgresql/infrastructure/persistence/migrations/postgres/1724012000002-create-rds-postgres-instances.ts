import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableIndex,
  TableForeignKey,
} from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

/**
 * DB AWS RDS PostgreSQL Monitoring — db_monitoring_rds_postgresql_instances table
 *
 * Stores RDS PostgreSQL instance metadata discovered via AWS API,
 * including engine details, storage, networking, and monitoring configuration.
 */
export class CreateRdsPostgresInstances1724012000002
  extends BaseMigration
  implements MigrationInterface
{
  name = "CreateRdsPostgresInstances1724012000002";
  moduleName = "monitoring-db-aws-rds-postgresql";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Creating db_monitoring_rds_postgresql_instances table...");

    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "db_monitoring_rds_postgresql_instances",
        columns: [
          {
            name: "id",
            type: "uuid",
            isPrimary: true,
            generationStrategy: "uuid",
            default: "uuid_generate_v4()",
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
            name: "credential_id",
            type: "uuid",
            isNullable: false,
          },
          {
            name: "db_instance_identifier",
            type: "varchar",
            length: "255",
            isNullable: false,
          },
          {
            name: "display_name",
            type: "varchar",
            length: "255",
            isNullable: true,
          },
          {
            name: "engine",
            type: "varchar",
            length: "50",
            default: "'postgres'",
            isNullable: false,
          },
          {
            name: "engine_version",
            type: "varchar",
            length: "50",
            isNullable: true,
          },
          {
            name: "db_instance_class",
            type: "varchar",
            length: "100",
            isNullable: true,
          },
          {
            name: "storage_type",
            type: "varchar",
            length: "50",
            isNullable: true,
          },
          {
            name: "allocated_storage",
            type: "integer",
            isNullable: true,
          },
          {
            name: "max_allocated_storage",
            type: "integer",
            isNullable: true,
          },
          {
            name: "multi_az",
            type: "boolean",
            default: false,
          },
          {
            name: "availability_zone",
            type: "varchar",
            length: "50",
            isNullable: true,
          },
          {
            name: "endpoint_address",
            type: "varchar",
            length: "512",
            isNullable: true,
          },
          {
            name: "endpoint_port",
            type: "integer",
            default: 5432,
          },
          {
            name: "vpc_id",
            type: "varchar",
            length: "255",
            isNullable: true,
          },
          {
            name: "subnet_group",
            type: "varchar",
            length: "255",
            isNullable: true,
          },
          {
            name: "db_parameter_group",
            type: "varchar",
            length: "255",
            isNullable: true,
          },
          {
            name: "enhanced_monitoring_enabled",
            type: "boolean",
            default: false,
          },
          {
            name: "enhanced_monitoring_interval",
            type: "integer",
            isNullable: true,
            comment: "Interval in seconds (0, 1, 5, 10, 15, 30, 60)",
          },
          {
            name: "performance_insights_enabled",
            type: "boolean",
            default: false,
          },
          {
            name: "performance_insights_retention",
            type: "integer",
            isNullable: true,
            comment: "Retention in days (7, 731, or custom)",
          },
          {
            name: "status",
            type: "varchar",
            length: "50",
            isNullable: true,
          },
          {
            name: "read_replica_source_identifier",
            type: "varchar",
            length: "255",
            isNullable: true,
          },
          {
            name: "read_replica_identifiers",
            type: "jsonb",
            default: "'[]'",
          },
          {
            name: "pending_modified_values",
            type: "jsonb",
            default: "'{}'",
          },
          {
            name: "deletion_protection",
            type: "boolean",
            default: true,
          },
          {
            name: "auto_minor_version_upgrade",
            type: "boolean",
            default: true,
          },
          {
            name: "db_instance_arn",
            type: "varchar",
            length: "512",
            isNullable: true,
          },
          {
            name: "db_instance_status",
            type: "varchar",
            length: "50",
            isNullable: true,
          },
          {
            name: "storage_encrypted",
            type: "boolean",
            default: false,
          },
          {
            name: "backup_retention_period",
            type: "integer",
            default: 0,
          },
          {
            name: "preferred_backup_window",
            type: "varchar",
            length: "50",
            isNullable: true,
          },
          {
            name: "preferred_maintenance_window",
            type: "varchar",
            length: "50",
            isNullable: true,
          },
          {
            name: "storage_throughput",
            type: "integer",
            isNullable: true,
          },
          {
            name: "performance_insights_retention_days",
            type: "integer",
            isNullable: true,
          },
          {
            name: "enabled_cloudwatch_logs_exports",
            type: "jsonb",
            default: "'[]'",
          },
          {
            name: "instance_create_time",
            type: "timestamptz",
            isNullable: true,
          },
          {
            name: "vpc_security_groups",
            type: "jsonb",
            default: "'[]'",
          },
          {
            name: "aws_tags",
            type: "jsonb",
            default: "'[]'",
          },
          {
            name: "last_sync_at",
            type: "timestamptz",
            isNullable: true,
          },
          {
            name: "last_sync_error",
            type: "varchar",
            length: "1024",
            isNullable: true,
          },
          {
            name: "tags",
            type: "jsonb",
            default: "'{}'",
          },
          {
            name: "collection_enabled",
            type: "boolean",
            default: true,
          },
          {
            name: "agent_connection_id",
            type: "uuid",
            isNullable: true,
          },
          {
            name: "last_synced_at",
            type: "timestamptz",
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

    // Index on organization_id
    await this.createIndexIfNotExists(
      queryRunner,
      "db_monitoring_rds_postgresql_instances",
      new TableIndex({
        name: "IDX_db_rds_pg_instances_org_id",
        columnNames: ["organization_id"],
      }),
    );

    // Index on credential_id
    await this.createIndexIfNotExists(
      queryRunner,
      "db_monitoring_rds_postgresql_instances",
      new TableIndex({
        name: "IDX_db_rds_pg_instances_credential_id",
        columnNames: ["credential_id"],
      }),
    );

    // Unique constraint on (organization_id, credential_id, db_instance_identifier) where deleted_at IS NULL
    const uniqueIndexExists = await queryRunner.query(
      `SELECT EXISTS (
        SELECT 1 FROM pg_indexes
        WHERE schemaname = 'public'
        AND tablename = 'db_monitoring_rds_postgresql_instances'
        AND indexname = 'UQ_db_rds_pg_instances_org_cred_identifier'
      )`,
    );

    if (!uniqueIndexExists[0]?.exists) {
      await queryRunner.query(
        `CREATE UNIQUE INDEX "UQ_db_rds_pg_instances_org_cred_identifier"
         ON db_monitoring_rds_postgresql_instances (organization_id, credential_id, db_instance_identifier)
         WHERE deleted_at IS NULL`,
      );
      this.log(
        "Created unique index UQ_db_rds_pg_instances_org_cred_identifier",
      );
    }

    // FK to db_monitoring_aws_credentials
    const hasCredentials = await queryRunner
      .query(
        `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'db_monitoring_aws_credentials')`,
      )
      .then((r) => r[0]?.exists);

    if (hasCredentials) {
      await this.createForeignKeyIfNotExists(
        queryRunner,
        "db_monitoring_rds_postgresql_instances",
        new TableForeignKey({
          name: "FK_db_rds_pg_instances_credential",
          columnNames: ["credential_id"],
          referencedTableName: "db_monitoring_aws_credentials",
          referencedColumnNames: ["id"],
          onDelete: "CASCADE",
        }),
      );
    }

    this.log("db_monitoring_rds_postgresql_instances table created successfully");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log("Dropping db_monitoring_rds_postgresql_instances table...");
    await queryRunner.dropTable(
      "db_monitoring_rds_postgresql_instances",
      true,
      true,
      true,
    );
    this.log("db_monitoring_rds_postgresql_instances table dropped");
  }
}
