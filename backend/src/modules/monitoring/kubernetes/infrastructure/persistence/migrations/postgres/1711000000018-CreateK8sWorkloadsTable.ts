import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
  TableIndex,
} from "typeorm";

export class CreateK8sWorkloadsTable1711000000018 implements MigrationInterface {
  name = "CreateK8sWorkloadsTable1711000000018";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: "kubernetes_workloads",
        columns: [
          {
            name: "id",
            type: "uuid",
            isPrimary: true,
            generationStrategy: "uuid",
            default: "gen_random_uuid()",
          },
          { name: "cluster_id", type: "uuid", isNullable: false },
          { name: "namespace_id", type: "uuid", isNullable: true },
          { name: "organization_id", type: "uuid", isNullable: true },
          { name: "name", type: "varchar", length: "255", isNullable: false },
          { name: "kind", type: "varchar", length: "50", isNullable: false },
          {
            name: "namespace",
            type: "varchar",
            length: "255",
            isNullable: false,
          },
          { name: "desired", type: "integer", default: 0 },
          { name: "current", type: "integer", default: 0 },
          { name: "ready", type: "integer", default: 0 },
          { name: "succeeded", type: "integer", default: 0 },
          { name: "failed", type: "integer", default: 0 },
          { name: "active", type: "integer", default: 0 },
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
      true,
    );

    await queryRunner.createIndex(
      "kubernetes_workloads",
      new TableIndex({
        name: "IDX_k8s_workloads_cluster_id",
        columnNames: ["cluster_id"],
      }),
    );
    await queryRunner.createIndex(
      "kubernetes_workloads",
      new TableIndex({
        name: "IDX_k8s_workloads_namespace_id",
        columnNames: ["namespace_id", "cluster_id"],
      }),
    );
    await queryRunner.createIndex(
      "kubernetes_workloads",
      new TableIndex({
        name: "IDX_k8s_workloads_kind",
        columnNames: ["kind", "cluster_id"],
      }),
    );
    await queryRunner.createIndex(
      "kubernetes_workloads",
      new TableIndex({
        name: "IDX_k8s_workloads_name",
        columnNames: ["name", "kind", "cluster_id", "namespace_id"],
      }),
    );

    await queryRunner.createForeignKey(
      "kubernetes_workloads",
      new TableForeignKey({
        name: "FK_k8s_workloads_cluster",
        columnNames: ["cluster_id"],
        referencedTableName: "kubernetes_clusters",
        referencedColumnNames: ["id"],
        onDelete: "CASCADE",
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropForeignKey(
      "kubernetes_workloads",
      "FK_k8s_workloads_cluster",
    );
    await queryRunner.dropIndex(
      "kubernetes_workloads",
      "IDX_k8s_workloads_name",
    );
    await queryRunner.dropIndex(
      "kubernetes_workloads",
      "IDX_k8s_workloads_kind",
    );
    await queryRunner.dropIndex(
      "kubernetes_workloads",
      "IDX_k8s_workloads_namespace_id",
    );
    await queryRunner.dropIndex(
      "kubernetes_workloads",
      "IDX_k8s_workloads_cluster_id",
    );
    await queryRunner.dropTable("kubernetes_workloads");
  }
}
