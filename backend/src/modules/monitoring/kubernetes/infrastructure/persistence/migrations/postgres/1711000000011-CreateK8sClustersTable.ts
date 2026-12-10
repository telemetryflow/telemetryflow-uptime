import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableIndex,
  TableForeignKey,
} from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

export class CreateK8sClustersTable1711000000011
  extends BaseMigration
  implements MigrationInterface
{
  name = "CreateK8sClustersTable1711000000011";
  moduleName = "monitoring-kubernetes";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Creating kubernetes_clusters table...");

    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "kubernetes_clusters",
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
            name: "api_server_url",
            type: "varchar",
            length: "500",
            isNullable: true,
          },
          { name: "version", type: "varchar", length: "50", isNullable: true },
          {
            name: "provider",
            type: "varchar",
            length: "50",
            isNullable: false,
          },
          { name: "region", type: "varchar", length: "50", isNullable: true },
          {
            name: "status",
            type: "varchar",
            length: "20",
            default: "'unknown'",
          },
          { name: "node_count", type: "integer", default: 0 },
          { name: "pod_count", type: "integer", default: 0 },
          { name: "namespace_count", type: "integer", default: 0 },
          { name: "labels", type: "jsonb", default: "'{}'" },
          { name: "annotations", type: "jsonb", default: "'{}'" },
          { name: "organization_id", type: "uuid", isNullable: false },
          { name: "workspace_id", type: "uuid", isNullable: true },
          { name: "tenant_id", type: "uuid", isNullable: true },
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
      "kubernetes_clusters",
      new TableIndex({
        name: "IDX_k8s_clusters_org_deleted",
        columnNames: ["organization_id", "deleted_at"],
      }),
    );
    await this.createIndexIfNotExists(
      queryRunner,
      "kubernetes_clusters",
      new TableIndex({
        name: "IDX_k8s_clusters_name_org_deleted",
        columnNames: ["name", "organization_id", "deleted_at"],
      }),
    );
    await this.createIndexIfNotExists(
      queryRunner,
      "kubernetes_clusters",
      new TableIndex({
        name: "IDX_k8s_clusters_provider_org_deleted",
        columnNames: ["provider", "organization_id", "deleted_at"],
      }),
    );
    await this.createIndexIfNotExists(
      queryRunner,
      "kubernetes_clusters",
      new TableIndex({
        name: "IDX_k8s_clusters_status_org_deleted",
        columnNames: ["status", "organization_id", "deleted_at"],
      }),
    );

    await this.createForeignKeyIfNotExists(
      queryRunner,
      "kubernetes_clusters",
      new TableForeignKey({
        name: "FK_k8s_clusters_organization",
        columnNames: ["organization_id"],
        referencedTableName: "organizations",
        referencedColumnNames: ["organization_id"],
        onDelete: "CASCADE",
      }),
    );

    this.log("Kubernetes clusters table created successfully");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log("Dropping kubernetes_clusters table...");
    await queryRunner.dropTable("kubernetes_clusters", true, true, true);
    this.log("Kubernetes clusters table dropped");
  }
}
