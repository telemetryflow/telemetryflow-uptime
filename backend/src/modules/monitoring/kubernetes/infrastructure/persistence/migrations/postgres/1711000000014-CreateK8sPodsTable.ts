import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableIndex,
  TableForeignKey,
} from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

export class CreateK8sPodsTable1711000000014
  extends BaseMigration
  implements MigrationInterface
{
  name = "CreateK8sPodsTable1711000000014";
  moduleName = "monitoring-kubernetes";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Creating kubernetes_pods table...");

    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "kubernetes_pods",
        columns: [
          {
            name: "id",
            type: "uuid",
            isPrimary: true,
            generationStrategy: "uuid",
            default: "uuid_generate_v4()",
          },
          { name: "cluster_id", type: "uuid", isNullable: false },
          { name: "namespace_id", type: "uuid", isNullable: true },
          { name: "node_id", type: "uuid", isNullable: true },
          { name: "name", type: "varchar", length: "255", isNullable: false },
          { name: "uid", type: "varchar", length: "255", isNullable: true },
          { name: "phase", type: "varchar", length: "20", isNullable: false },
          { name: "ip", type: "varchar", length: "45", isNullable: true },
          {
            name: "qos_class",
            type: "varchar",
            length: "20",
            isNullable: true,
          },
          { name: "restart_count", type: "integer", default: 0 },
          { name: "containers", type: "jsonb", default: "'[]'" },
          { name: "labels", type: "jsonb", default: "'{}'" },
          { name: "annotations", type: "jsonb", default: "'{}'" },
          { name: "conditions", type: "jsonb", default: "'[]'" },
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
      "kubernetes_pods",
      new TableIndex({
        name: "IDX_k8s_pods_cluster",
        columnNames: ["cluster_id"],
      }),
    );
    await this.createIndexIfNotExists(
      queryRunner,
      "kubernetes_pods",
      new TableIndex({
        name: "IDX_k8s_pods_namespace_cluster",
        columnNames: ["namespace_id", "cluster_id"],
      }),
    );
    await this.createIndexIfNotExists(
      queryRunner,
      "kubernetes_pods",
      new TableIndex({
        name: "IDX_k8s_pods_node_cluster",
        columnNames: ["node_id", "cluster_id"],
      }),
    );
    await this.createIndexIfNotExists(
      queryRunner,
      "kubernetes_pods",
      new TableIndex({
        name: "IDX_k8s_pods_phase_cluster",
        columnNames: ["phase", "cluster_id"],
      }),
    );
    await this.createIndexIfNotExists(
      queryRunner,
      "kubernetes_pods",
      new TableIndex({
        name: "IDX_k8s_pods_name_cluster",
        columnNames: ["name", "cluster_id"],
      }),
    );

    await this.createForeignKeyIfNotExists(
      queryRunner,
      "kubernetes_pods",
      new TableForeignKey({
        name: "FK_k8s_pods_cluster",
        columnNames: ["cluster_id"],
        referencedTableName: "kubernetes_clusters",
        referencedColumnNames: ["id"],
        onDelete: "CASCADE",
      }),
    );

    this.log("Kubernetes pods table created successfully");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log("Dropping kubernetes_pods table...");
    await queryRunner.dropTable("kubernetes_pods", true, true, true);
    this.log("Kubernetes pods table dropped");
  }
}
