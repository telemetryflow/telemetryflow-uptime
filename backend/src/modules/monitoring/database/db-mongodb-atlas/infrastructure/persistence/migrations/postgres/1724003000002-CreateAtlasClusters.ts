import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableIndex,
  TableForeignKey,
} from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

export class CreateAtlasClusters1724003000002
  extends BaseMigration
  implements MigrationInterface
{
  name = "CreateAtlasClusters1724003000002";
  moduleName = "monitoring-db-mongodb-atlas";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Creating atlas_clusters table...");

    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "atlas_clusters",
        columns: [
          { name: "id", type: "uuid", isPrimary: true, generationStrategy: "uuid", default: "uuid_generate_v4()" },
          { name: "connection_id", type: "uuid", isNullable: false },
          { name: "organization_id", type: "uuid", isNullable: false },
          { name: "workspace_id", type: "uuid", isNullable: false },
          { name: "cluster_name", type: "varchar", length: "255", isNullable: false },
          { name: "cluster_type", type: "varchar", length: "50", isNullable: true },
          { name: "mongodb_version", type: "varchar", length: "50", isNullable: true },
          { name: "state_name", type: "varchar", length: "50", isNullable: true },
          { name: "provider_name", type: "varchar", length: "50", isNullable: true },
          { name: "instance_size_name", type: "varchar", length: "50", isNullable: true },
          { name: "region_name", type: "varchar", length: "100", isNullable: true },
          { name: "disk_size_gb", type: "float", isNullable: true },
          { name: "backup_enabled", type: "boolean", default: false },
          { name: "pit_enabled", type: "boolean", default: false },
          { name: "auto_scaling_compute", type: "jsonb", default: "'{}'" },
          { name: "auto_scaling_disk", type: "jsonb", default: "'{}'" },
          { name: "connection_string_srv", type: "varchar", length: "500", isNullable: true },
          { name: "connection_string_std", type: "varchar", length: "500", isNullable: true },
          { name: "metadata", type: "jsonb", default: "'{}'" },
          { name: "last_sync_at", type: "timestamptz", isNullable: true },
          { name: "created_at", type: "timestamptz", default: "now()" },
          { name: "updated_at", type: "timestamptz", default: "now()" },
          { name: "deleted_at", type: "timestamptz", isNullable: true },
        ],
        uniques: [
          { name: "UQ_atlas_clusters_connection_name", columnNames: ["connection_id", "cluster_name"] },
        ],
      }),
    );

    const indexes = [
      { name: "IDX_atlas_clusters_org_id", column: "organization_id" },
      { name: "IDX_atlas_clusters_workspace_id", column: "workspace_id" },
      { name: "IDX_atlas_clusters_connection_id", column: "connection_id" },
    ];

    for (const idx of indexes) {
      await this.createIndexIfNotExists(queryRunner, "atlas_clusters", new TableIndex({
        name: idx.name, columnNames: [idx.column],
      }));
    }

    await this.createForeignKeyIfNotExists(queryRunner, "atlas_clusters", new TableForeignKey({
      name: "FK_atlas_clusters_connection",
      columnNames: ["connection_id"],
      referencedTableName: "atlas_connections",
      referencedColumnNames: ["id"],
      onDelete: "CASCADE",
    }));

    this.log("atlas_clusters table created");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log("Dropping atlas_clusters table...");
    await queryRunner.dropTable("atlas_clusters", true, true, true);
    this.log("atlas_clusters table dropped");
  }
}
