import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
  TableIndex,
} from "typeorm";

export class CreateK8sGatewaysTable1711000000040
  implements MigrationInterface
{
  name = "CreateK8sGatewaysTable1711000000040";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: "kubernetes_gateways",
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
            name: "gateway_class_name",
            type: "varchar",
            length: "255",
            isNullable: true,
          },
          { name: "listeners", type: "jsonb", default: "'[]'" },
          { name: "addresses", type: "jsonb", default: "'[]'" },
          { name: "attached_routes", type: "integer", default: 0 },
          { name: "status", type: "varchar", length: "64", isNullable: true },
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
      "kubernetes_gateways",
      new TableIndex({
        name: "IDX_k8s_gateways_cluster_id",
        columnNames: ["cluster_id"],
      }),
    );
    await queryRunner.createIndex(
      "kubernetes_gateways",
      new TableIndex({
        name: "IDX_k8s_gateways_namespace_id",
        columnNames: ["namespace_id", "cluster_id"],
      }),
    );
    await queryRunner.createIndex(
      "kubernetes_gateways",
      new TableIndex({
        name: "IDX_k8s_gateways_name",
        columnNames: ["name", "cluster_id", "namespace_id"],
      }),
    );

    await queryRunner.createForeignKey(
      "kubernetes_gateways",
      new TableForeignKey({
        name: "FK_k8s_gateways_cluster",
        columnNames: ["cluster_id"],
        referencedTableName: "kubernetes_clusters",
        referencedColumnNames: ["id"],
        onDelete: "CASCADE",
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropForeignKey(
      "kubernetes_gateways",
      "FK_k8s_gateways_cluster",
    );
    await queryRunner.dropIndex("kubernetes_gateways", "IDX_k8s_gateways_name");
    await queryRunner.dropIndex(
      "kubernetes_gateways",
      "IDX_k8s_gateways_namespace_id",
    );
    await queryRunner.dropIndex(
      "kubernetes_gateways",
      "IDX_k8s_gateways_cluster_id",
    );
    await queryRunner.dropTable("kubernetes_gateways");
  }
}
