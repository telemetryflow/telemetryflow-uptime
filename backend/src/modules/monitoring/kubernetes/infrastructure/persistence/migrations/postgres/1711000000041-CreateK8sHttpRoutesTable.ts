import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
  TableIndex,
} from "typeorm";

export class CreateK8sHttpRoutesTable1711000000041
  implements MigrationInterface
{
  name = "CreateK8sHttpRoutesTable1711000000041";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: "kubernetes_http_routes",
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
          { name: "parent_refs", type: "jsonb", default: "'[]'" },
          { name: "hostnames", type: "jsonb", default: "'[]'" },
          { name: "rules", type: "jsonb", default: "'[]'" },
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
      "kubernetes_http_routes",
      new TableIndex({
        name: "IDX_k8s_http_routes_cluster_id",
        columnNames: ["cluster_id"],
      }),
    );
    await queryRunner.createIndex(
      "kubernetes_http_routes",
      new TableIndex({
        name: "IDX_k8s_http_routes_namespace_id",
        columnNames: ["namespace_id", "cluster_id"],
      }),
    );
    await queryRunner.createIndex(
      "kubernetes_http_routes",
      new TableIndex({
        name: "IDX_k8s_http_routes_name",
        columnNames: ["name", "cluster_id", "namespace_id"],
      }),
    );

    await queryRunner.createForeignKey(
      "kubernetes_http_routes",
      new TableForeignKey({
        name: "FK_k8s_http_routes_cluster",
        columnNames: ["cluster_id"],
        referencedTableName: "kubernetes_clusters",
        referencedColumnNames: ["id"],
        onDelete: "CASCADE",
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropForeignKey(
      "kubernetes_http_routes",
      "FK_k8s_http_routes_cluster",
    );
    await queryRunner.dropIndex(
      "kubernetes_http_routes",
      "IDX_k8s_http_routes_name",
    );
    await queryRunner.dropIndex(
      "kubernetes_http_routes",
      "IDX_k8s_http_routes_namespace_id",
    );
    await queryRunner.dropIndex(
      "kubernetes_http_routes",
      "IDX_k8s_http_routes_cluster_id",
    );
    await queryRunner.dropTable("kubernetes_http_routes");
  }
}
