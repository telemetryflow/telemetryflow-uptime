import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableIndex,
  TableForeignKey,
} from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

/**
 * DB Aurora RDS Monitoring — aurora_cluster_topology table
 *
 * Stores Aurora cluster topology metadata including writer/reader instances,
 * endpoints, serverless v2 configuration, and global database status.
 */
export class CreateAuroraClusterTopology1724005000001
  extends BaseMigration
  implements MigrationInterface
{
  name = "CreateAuroraClusterTopology1724005000001";
  moduleName = "monitoring-db-aws-rds-aurora";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Creating aurora_cluster_topology table...");

    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "aurora_cluster_topology",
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
            name: "db_connection_id",
            type: "uuid",
            isNullable: false,
          },
          {
            name: "cluster_arn",
            type: "varchar",
            length: "512",
            isNullable: false,
          },
          {
            name: "cluster_identifier",
            type: "varchar",
            length: "255",
            isNullable: false,
          },
          {
            name: "engine_type",
            type: "varchar",
            length: "50",
            isNullable: false,
          },
          {
            name: "engine_version",
            type: "varchar",
            length: "50",
            isNullable: true,
          },
          {
            name: "cluster_status",
            type: "varchar",
            length: "50",
            isNullable: true,
          },
          {
            name: "writer_instance_id",
            type: "varchar",
            length: "255",
            isNullable: true,
          },
          {
            name: "reader_instance_ids",
            type: "jsonb",
            default: "'[]'",
          },
          {
            name: "cluster_endpoint",
            type: "varchar",
            length: "512",
            isNullable: true,
          },
          {
            name: "reader_endpoint",
            type: "varchar",
            length: "512",
            isNullable: true,
          },
          {
            name: "custom_endpoints",
            type: "jsonb",
            default: "'[]'",
          },
          {
            name: "availability_zones",
            type: "jsonb",
            default: "'[]'",
          },
          {
            name: "is_serverless_v2",
            type: "boolean",
            default: false,
          },
          {
            name: "min_acu",
            type: "decimal",
            precision: 5,
            scale: 1,
            isNullable: true,
          },
          {
            name: "max_acu",
            type: "decimal",
            precision: 5,
            scale: 1,
            isNullable: true,
          },
          {
            name: "is_global_database",
            type: "boolean",
            default: false,
          },
          {
            name: "global_cluster_arn",
            type: "varchar",
            length: "512",
            isNullable: true,
          },
          {
            name: "backtrack_window",
            type: "integer",
            isNullable: true,
          },
          {
            name: "parallel_query_enabled",
            type: "boolean",
            default: false,
          },
          {
            name: "deletion_protection",
            type: "boolean",
            default: true,
          },
          {
            name: "last_topology_sync_at",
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
        uniques: [
          {
            name: "UQ_aurora_cluster_topology_org_cluster",
            columnNames: ["organization_id", "cluster_identifier"],
          },
        ],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "aurora_cluster_topology",
      new TableIndex({
        name: "IDX_aurora_cluster_topology_org_id",
        columnNames: ["organization_id"],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "aurora_cluster_topology",
      new TableIndex({
        name: "IDX_aurora_cluster_topology_connection_id",
        columnNames: ["db_connection_id"],
      }),
    );

    // FK to organizations if table exists
    const hasOrgs = await queryRunner
      .query(
        `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'organizations')`,
      )
      .then((r) => r[0]?.exists);

    if (hasOrgs) {
      await this.createForeignKeyIfNotExists(
        queryRunner,
        "aurora_cluster_topology",
        new TableForeignKey({
          name: "FK_aurora_cluster_topology_organization",
          columnNames: ["organization_id"],
          referencedTableName: "organizations",
          referencedColumnNames: ["organization_id"],
          onDelete: "CASCADE",
        }),
      );
    }

    this.log("aurora_cluster_topology table created successfully");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log("Dropping aurora_cluster_topology table...");
    await queryRunner.dropTable("aurora_cluster_topology", true, true, true);
    this.log("aurora_cluster_topology table dropped");
  }
}
