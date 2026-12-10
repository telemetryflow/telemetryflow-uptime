import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
  TableIndex,
} from "typeorm";

export class CreateK8sServicesTable1711000000019 implements MigrationInterface {
  name = "CreateK8sServicesTable1711000000019";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: "kubernetes_services",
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
          { name: "type", type: "varchar", length: "50", isNullable: false },
          {
            name: "cluster_ip",
            type: "varchar",
            length: "64",
            isNullable: true,
          },
          { name: "endpoint_count", type: "integer", default: 0 },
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
      "kubernetes_services",
      new TableIndex({
        name: "IDX_k8s_services_cluster_id",
        columnNames: ["cluster_id"],
      }),
    );
    await queryRunner.createIndex(
      "kubernetes_services",
      new TableIndex({
        name: "IDX_k8s_services_namespace_id",
        columnNames: ["namespace_id", "cluster_id"],
      }),
    );
    await queryRunner.createIndex(
      "kubernetes_services",
      new TableIndex({
        name: "IDX_k8s_services_type",
        columnNames: ["type", "cluster_id"],
      }),
    );
    await queryRunner.createIndex(
      "kubernetes_services",
      new TableIndex({
        name: "IDX_k8s_services_name",
        columnNames: ["name", "cluster_id", "namespace_id"],
      }),
    );

    await queryRunner.createForeignKey(
      "kubernetes_services",
      new TableForeignKey({
        name: "FK_k8s_services_cluster",
        columnNames: ["cluster_id"],
        referencedTableName: "kubernetes_clusters",
        referencedColumnNames: ["id"],
        onDelete: "CASCADE",
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropForeignKey(
      "kubernetes_services",
      "FK_k8s_services_cluster",
    );
    await queryRunner.dropIndex("kubernetes_services", "IDX_k8s_services_name");
    await queryRunner.dropIndex("kubernetes_services", "IDX_k8s_services_type");
    await queryRunner.dropIndex(
      "kubernetes_services",
      "IDX_k8s_services_namespace_id",
    );
    await queryRunner.dropIndex(
      "kubernetes_services",
      "IDX_k8s_services_cluster_id",
    );
    await queryRunner.dropTable("kubernetes_services");
  }
}
