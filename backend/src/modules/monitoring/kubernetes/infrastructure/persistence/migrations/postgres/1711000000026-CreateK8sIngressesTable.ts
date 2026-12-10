import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
  TableIndex,
} from "typeorm";

export class CreateK8sIngressesTable1711000000026
  implements MigrationInterface
{
  name = "CreateK8sIngressesTable1711000000026";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: "kubernetes_ingresses",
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
          {
            name: "namespace",
            type: "varchar",
            length: "255",
            isNullable: false,
          },
          {
            name: "ingress_class",
            type: "varchar",
            length: "255",
            isNullable: true,
          },
          { name: "rules", type: "jsonb", default: "'[]'" },
          { name: "tls", type: "jsonb", default: "'[]'" },
          { name: "load_balancers", type: "jsonb", default: "'[]'" },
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
      "kubernetes_ingresses",
      new TableIndex({
        name: "IDX_k8s_ingresses_cluster_id",
        columnNames: ["cluster_id"],
      }),
    );
    await queryRunner.createIndex(
      "kubernetes_ingresses",
      new TableIndex({
        name: "IDX_k8s_ingresses_namespace_id",
        columnNames: ["namespace_id", "cluster_id"],
      }),
    );
    await queryRunner.createIndex(
      "kubernetes_ingresses",
      new TableIndex({
        name: "IDX_k8s_ingresses_name",
        columnNames: ["name", "cluster_id", "namespace_id"],
      }),
    );

    await queryRunner.createForeignKey(
      "kubernetes_ingresses",
      new TableForeignKey({
        name: "FK_k8s_ingresses_cluster",
        columnNames: ["cluster_id"],
        referencedTableName: "kubernetes_clusters",
        referencedColumnNames: ["id"],
        onDelete: "CASCADE",
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropForeignKey(
      "kubernetes_ingresses",
      "FK_k8s_ingresses_cluster",
    );
    await queryRunner.dropIndex(
      "kubernetes_ingresses",
      "IDX_k8s_ingresses_name",
    );
    await queryRunner.dropIndex(
      "kubernetes_ingresses",
      "IDX_k8s_ingresses_namespace_id",
    );
    await queryRunner.dropIndex(
      "kubernetes_ingresses",
      "IDX_k8s_ingresses_cluster_id",
    );
    await queryRunner.dropTable("kubernetes_ingresses");
  }
}
