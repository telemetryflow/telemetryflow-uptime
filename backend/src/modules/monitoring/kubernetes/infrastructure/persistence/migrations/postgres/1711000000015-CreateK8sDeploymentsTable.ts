import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
  TableIndex,
} from "typeorm";

export class CreateK8sDeploymentsTable1711000000015 implements MigrationInterface {
  name = "CreateK8sDeploymentsTable1711000000015";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: "kubernetes_deployments",
        columns: [
          {
            name: "id",
            type: "uuid",
            isPrimary: true,
            generationStrategy: "uuid",
            default: "gen_random_uuid()",
          },
          {
            name: "cluster_id",
            type: "uuid",
            isNullable: false,
          },
          {
            name: "namespace_id",
            type: "uuid",
            isNullable: false,
          },
          {
            name: "organization_id",
            type: "uuid",
            isNullable: false,
          },
          {
            name: "name",
            type: "varchar",
            length: "255",
            isNullable: false,
          },
          {
            name: "uid",
            type: "varchar",
            length: "255",
            isNullable: true,
          },
          {
            name: "replicas",
            type: "integer",
            default: 1,
          },
          {
            name: "ready_replicas",
            type: "integer",
            default: 0,
          },
          {
            name: "available_replicas",
            type: "integer",
            default: 0,
          },
          {
            name: "unavailable_replicas",
            type: "integer",
            default: 0,
          },
          {
            name: "updated_replicas",
            type: "integer",
            default: 0,
          },
          {
            name: "strategy",
            type: "jsonb",
            default: "'{}'",
          },
          {
            name: "containers",
            type: "jsonb",
            default: "'[]'",
          },
          {
            name: "labels",
            type: "jsonb",
            default: "'{}'",
          },
          {
            name: "annotations",
            type: "jsonb",
            default: "'{}'",
          },
          {
            name: "selector",
            type: "jsonb",
            default: "'{}'",
          },
          {
            name: "conditions",
            type: "jsonb",
            default: "'[]'",
          },
          {
            name: "generation",
            type: "integer",
            default: 1,
          },
          {
            name: "observed_generation",
            type: "integer",
            isNullable: true,
          },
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

    // Create indexes
    await queryRunner.createIndex(
      "kubernetes_deployments",
      new TableIndex({
        name: "IDX_k8s_deployments_cluster_id",
        columnNames: ["cluster_id"],
      }),
    );

    await queryRunner.createIndex(
      "kubernetes_deployments",
      new TableIndex({
        name: "IDX_k8s_deployments_namespace_id",
        columnNames: ["namespace_id", "cluster_id"],
      }),
    );

    await queryRunner.createIndex(
      "kubernetes_deployments",
      new TableIndex({
        name: "IDX_k8s_deployments_organization_id",
        columnNames: ["organization_id", "cluster_id"],
      }),
    );

    await queryRunner.createIndex(
      "kubernetes_deployments",
      new TableIndex({
        name: "IDX_k8s_deployments_name",
        columnNames: ["name", "cluster_id", "namespace_id"],
      }),
    );

    // Create foreign key to clusters
    await queryRunner.createForeignKey(
      "kubernetes_deployments",
      new TableForeignKey({
        name: "FK_k8s_deployments_cluster",
        columnNames: ["cluster_id"],
        referencedTableName: "kubernetes_clusters",
        referencedColumnNames: ["id"],
        onDelete: "CASCADE",
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropForeignKey(
      "kubernetes_deployments",
      "FK_k8s_deployments_cluster",
    );
    await queryRunner.dropIndex(
      "kubernetes_deployments",
      "IDX_k8s_deployments_name",
    );
    await queryRunner.dropIndex(
      "kubernetes_deployments",
      "IDX_k8s_deployments_organization_id",
    );
    await queryRunner.dropIndex(
      "kubernetes_deployments",
      "IDX_k8s_deployments_namespace_id",
    );
    await queryRunner.dropIndex(
      "kubernetes_deployments",
      "IDX_k8s_deployments_cluster_id",
    );
    await queryRunner.dropTable("kubernetes_deployments");
  }
}
