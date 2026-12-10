import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
  TableIndex,
} from "typeorm";

export class CreateK8sPVCsTable1711000000017 implements MigrationInterface {
  name = "CreateK8sPVCsTable1711000000017";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: "kubernetes_persistent_volume_claims",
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
            name: "access_modes",
            type: "jsonb",
            default: "'[]'",
          },
          {
            name: "storage_class_name",
            type: "varchar",
            length: "255",
            isNullable: false,
          },
          {
            name: "volume_name",
            type: "varchar",
            length: "255",
            isNullable: true,
          },
          {
            name: "volume_mode",
            type: "varchar",
            length: "20",
            default: "'Filesystem'",
          },
          {
            name: "phase",
            type: "varchar",
            length: "20",
            isNullable: false,
          },
          {
            name: "resources",
            type: "jsonb",
            default: "'{}'",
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
            isNullable: true,
          },
          {
            name: "conditions",
            type: "jsonb",
            default: "'[]'",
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

    await queryRunner.createIndex(
      "kubernetes_persistent_volume_claims",
      new TableIndex({
        name: "IDX_k8s_pvcs_cluster_id",
        columnNames: ["cluster_id"],
      }),
    );

    await queryRunner.createIndex(
      "kubernetes_persistent_volume_claims",
      new TableIndex({
        name: "IDX_k8s_pvcs_namespace_id",
        columnNames: ["namespace_id", "cluster_id"],
      }),
    );

    await queryRunner.createIndex(
      "kubernetes_persistent_volume_claims",
      new TableIndex({
        name: "IDX_k8s_pvcs_organization_id",
        columnNames: ["organization_id", "cluster_id"],
      }),
    );

    await queryRunner.createIndex(
      "kubernetes_persistent_volume_claims",
      new TableIndex({
        name: "IDX_k8s_pvcs_storage_class",
        columnNames: ["storage_class_name", "cluster_id"],
      }),
    );

    await queryRunner.createIndex(
      "kubernetes_persistent_volume_claims",
      new TableIndex({
        name: "IDX_k8s_pvcs_phase",
        columnNames: ["phase", "cluster_id"],
      }),
    );

    await queryRunner.createIndex(
      "kubernetes_persistent_volume_claims",
      new TableIndex({
        name: "IDX_k8s_pvcs_name",
        columnNames: ["name", "cluster_id", "namespace_id"],
      }),
    );

    await queryRunner.createForeignKey(
      "kubernetes_persistent_volume_claims",
      new TableForeignKey({
        name: "FK_k8s_pvcs_cluster",
        columnNames: ["cluster_id"],
        referencedTableName: "kubernetes_clusters",
        referencedColumnNames: ["id"],
        onDelete: "CASCADE",
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropForeignKey(
      "kubernetes_persistent_volume_claims",
      "FK_k8s_pvcs_cluster",
    );
    await queryRunner.dropIndex(
      "kubernetes_persistent_volume_claims",
      "IDX_k8s_pvcs_name",
    );
    await queryRunner.dropIndex(
      "kubernetes_persistent_volume_claims",
      "IDX_k8s_pvcs_phase",
    );
    await queryRunner.dropIndex(
      "kubernetes_persistent_volume_claims",
      "IDX_k8s_pvcs_storage_class",
    );
    await queryRunner.dropIndex(
      "kubernetes_persistent_volume_claims",
      "IDX_k8s_pvcs_organization_id",
    );
    await queryRunner.dropIndex(
      "kubernetes_persistent_volume_claims",
      "IDX_k8s_pvcs_namespace_id",
    );
    await queryRunner.dropIndex(
      "kubernetes_persistent_volume_claims",
      "IDX_k8s_pvcs_cluster_id",
    );
    await queryRunner.dropTable("kubernetes_persistent_volume_claims");
  }
}
