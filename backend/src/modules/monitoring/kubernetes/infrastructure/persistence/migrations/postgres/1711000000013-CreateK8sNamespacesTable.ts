import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableIndex,
  TableForeignKey,
} from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

export class CreateK8sNamespacesTable1711000000013
  extends BaseMigration
  implements MigrationInterface
{
  name = "CreateK8sNamespacesTable1711000000013";
  moduleName = "monitoring-kubernetes";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Creating kubernetes_namespaces table...");

    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "kubernetes_namespaces",
        columns: [
          {
            name: "id",
            type: "uuid",
            isPrimary: true,
            generationStrategy: "uuid",
            default: "uuid_generate_v4()",
          },
          { name: "cluster_id", type: "uuid", isNullable: false },
          { name: "name", type: "varchar", length: "255", isNullable: false },
          { name: "uid", type: "varchar", length: "255", isNullable: true },
          { name: "status", type: "varchar", length: "20", isNullable: false },
          { name: "labels", type: "jsonb", default: "'{}'" },
          { name: "annotations", type: "jsonb", default: "'{}'" },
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
        ],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "kubernetes_namespaces",
      new TableIndex({
        name: "IDX_k8s_namespaces_cluster",
        columnNames: ["cluster_id"],
      }),
    );
    await this.createIndexIfNotExists(
      queryRunner,
      "kubernetes_namespaces",
      new TableIndex({
        name: "IDX_k8s_namespaces_status_cluster",
        columnNames: ["status", "cluster_id"],
      }),
    );
    await this.createIndexIfNotExists(
      queryRunner,
      "kubernetes_namespaces",
      new TableIndex({
        name: "IDX_k8s_namespaces_name_cluster",
        columnNames: ["name", "cluster_id"],
      }),
    );

    await this.createForeignKeyIfNotExists(
      queryRunner,
      "kubernetes_namespaces",
      new TableForeignKey({
        name: "FK_k8s_namespaces_cluster",
        columnNames: ["cluster_id"],
        referencedTableName: "kubernetes_clusters",
        referencedColumnNames: ["id"],
        onDelete: "CASCADE",
      }),
    );

    this.log("Kubernetes namespaces table created successfully");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log("Dropping kubernetes_namespaces table...");
    await queryRunner.dropTable("kubernetes_namespaces", true, true, true);
    this.log("Kubernetes namespaces table dropped");
  }
}
