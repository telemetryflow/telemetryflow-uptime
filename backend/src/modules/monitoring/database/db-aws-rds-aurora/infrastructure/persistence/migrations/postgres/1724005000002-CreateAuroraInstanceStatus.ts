import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableIndex,
  TableForeignKey,
} from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

/**
 * DB Aurora RDS Monitoring — aurora_instance_status table
 *
 * Stores per-instance status for Aurora cluster members, including
 * writer/reader role, serverless v2 ACU, and promotion tier.
 */
export class CreateAuroraInstanceStatus1724005000002
  extends BaseMigration
  implements MigrationInterface
{
  name = "CreateAuroraInstanceStatus1724005000002";
  moduleName = "monitoring-db-aws-rds-aurora";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Creating aurora_instance_status table...");

    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "aurora_instance_status",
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
            name: "cluster_topology_id",
            type: "uuid",
            isNullable: false,
          },
          {
            name: "instance_identifier",
            type: "varchar",
            length: "255",
            isNullable: false,
          },
          {
            name: "instance_arn",
            type: "varchar",
            length: "512",
            isNullable: true,
          },
          {
            name: "instance_class",
            type: "varchar",
            length: "100",
            isNullable: true,
          },
          {
            name: "role",
            type: "varchar",
            length: "20",
            isNullable: false,
          },
          {
            name: "availability_zone",
            type: "varchar",
            length: "50",
            isNullable: true,
          },
          {
            name: "status",
            type: "varchar",
            length: "50",
            isNullable: true,
          },
          {
            name: "is_serverless_v2",
            type: "boolean",
            default: false,
          },
          {
            name: "current_acu",
            type: "decimal",
            precision: 5,
            scale: 1,
            isNullable: true,
          },
          {
            name: "promotion_tier",
            type: "integer",
            default: 1,
          },
          {
            name: "performance_insights_arn",
            type: "varchar",
            length: "512",
            isNullable: true,
          },
          {
            name: "engine_version",
            type: "varchar",
            length: "50",
            isNullable: true,
          },
          {
            name: "auto_minor_version_upgrade",
            type: "boolean",
            default: true,
          },
          {
            name: "last_status_sync_at",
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
            name: "UQ_aurora_instance_status_org_instance",
            columnNames: ["organization_id", "instance_identifier"],
          },
        ],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "aurora_instance_status",
      new TableIndex({
        name: "IDX_aurora_instance_status_cluster_topology_id",
        columnNames: ["cluster_topology_id"],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "aurora_instance_status",
      new TableIndex({
        name: "IDX_aurora_instance_status_role",
        columnNames: ["role"],
      }),
    );

    // FK to aurora_cluster_topology
    const hasTopology = await queryRunner
      .query(
        `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'aurora_cluster_topology')`,
      )
      .then((r) => r[0]?.exists);

    if (hasTopology) {
      await this.createForeignKeyIfNotExists(
        queryRunner,
        "aurora_instance_status",
        new TableForeignKey({
          name: "FK_aurora_instance_status_cluster_topology",
          columnNames: ["cluster_topology_id"],
          referencedTableName: "aurora_cluster_topology",
          referencedColumnNames: ["id"],
          onDelete: "CASCADE",
        }),
      );
    }

    this.log("aurora_instance_status table created successfully");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log("Dropping aurora_instance_status table...");
    await queryRunner.dropTable("aurora_instance_status", true, true, true);
    this.log("aurora_instance_status table dropped");
  }
}
