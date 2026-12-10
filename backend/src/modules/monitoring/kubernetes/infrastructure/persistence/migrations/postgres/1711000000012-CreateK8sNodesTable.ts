import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableIndex,
  TableForeignKey,
} from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

export class CreateK8sNodesTable1711000000012
  extends BaseMigration
  implements MigrationInterface
{
  name = "CreateK8sNodesTable1711000000012";
  moduleName = "monitoring-kubernetes";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Creating kubernetes_nodes table...");

    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "kubernetes_nodes",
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
          { name: "roles", type: "jsonb", default: "'[]'" },
          {
            name: "kubernetes_version",
            type: "varchar",
            length: "50",
            isNullable: true,
          },
          {
            name: "os_image",
            type: "varchar",
            length: "255",
            isNullable: true,
          },
          {
            name: "container_runtime",
            type: "varchar",
            length: "100",
            isNullable: true,
          },
          {
            name: "cpu_capacity",
            type: "varchar",
            length: "20",
            isNullable: true,
          },
          {
            name: "memory_capacity",
            type: "varchar",
            length: "20",
            isNullable: true,
          },
          { name: "pod_capacity", type: "integer", isNullable: true },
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
      "kubernetes_nodes",
      new TableIndex({
        name: "IDX_k8s_nodes_cluster",
        columnNames: ["cluster_id"],
      }),
    );
    await this.createIndexIfNotExists(
      queryRunner,
      "kubernetes_nodes",
      new TableIndex({
        name: "IDX_k8s_nodes_status_cluster",
        columnNames: ["status", "cluster_id"],
      }),
    );
    await this.createIndexIfNotExists(
      queryRunner,
      "kubernetes_nodes",
      new TableIndex({
        name: "IDX_k8s_nodes_name_cluster",
        columnNames: ["name", "cluster_id"],
      }),
    );

    await this.createForeignKeyIfNotExists(
      queryRunner,
      "kubernetes_nodes",
      new TableForeignKey({
        name: "FK_k8s_nodes_cluster",
        columnNames: ["cluster_id"],
        referencedTableName: "kubernetes_clusters",
        referencedColumnNames: ["id"],
        onDelete: "CASCADE",
      }),
    );

    this.log("Kubernetes nodes table created successfully");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log("Dropping kubernetes_nodes table...");
    await queryRunner.dropTable("kubernetes_nodes", true, true, true);
    this.log("Kubernetes nodes table dropped");
  }
}
