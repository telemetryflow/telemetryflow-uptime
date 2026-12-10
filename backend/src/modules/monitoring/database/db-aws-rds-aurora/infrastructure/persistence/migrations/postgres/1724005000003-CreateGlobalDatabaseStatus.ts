import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
} from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

/**
 * DB Aurora RDS Monitoring — global_database_status table
 *
 * Stores Aurora global database replication status, including primary
 * cluster reference, secondary clusters/regions, and encryption state.
 */
export class CreateGlobalDatabaseStatus1724005000003
  extends BaseMigration
  implements MigrationInterface
{
  name = "CreateGlobalDatabaseStatus1724005000003";
  moduleName = "monitoring-db-aws-rds-aurora";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Creating global_database_status table...");

    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "global_database_status",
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
            name: "global_cluster_arn",
            type: "varchar",
            length: "512",
            isNullable: false,
          },
          {
            name: "global_cluster_identifier",
            type: "varchar",
            length: "255",
            isNullable: false,
          },
          {
            name: "primary_cluster_id",
            type: "uuid",
            isNullable: true,
          },
          {
            name: "primary_region",
            type: "varchar",
            length: "50",
            isNullable: true,
          },
          {
            name: "secondary_clusters",
            type: "jsonb",
            default: "'[]'",
          },
          {
            name: "secondary_regions",
            type: "jsonb",
            default: "'[]'",
          },
          {
            name: "replication_status",
            type: "varchar",
            length: "50",
            isNullable: true,
          },
          {
            name: "storage_encrypted",
            type: "boolean",
            default: true,
          },
          {
            name: "last_sync_at",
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
            name: "UQ_global_database_status_org_global_cluster",
            columnNames: ["organization_id", "global_cluster_identifier"],
          },
        ],
      }),
    );

    // FK to aurora_cluster_topology for primary_cluster_id
    const hasTopology = await queryRunner
      .query(
        `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'aurora_cluster_topology')`,
      )
      .then((r) => r[0]?.exists);

    if (hasTopology) {
      await this.createForeignKeyIfNotExists(
        queryRunner,
        "global_database_status",
        new TableForeignKey({
          name: "FK_global_database_status_primary_cluster",
          columnNames: ["primary_cluster_id"],
          referencedTableName: "aurora_cluster_topology",
          referencedColumnNames: ["id"],
          onDelete: "SET NULL",
        }),
      );
    }

    this.log("global_database_status table created successfully");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log("Dropping global_database_status table...");
    await queryRunner.dropTable("global_database_status", true, true, true);
    this.log("global_database_status table dropped");
  }
}
