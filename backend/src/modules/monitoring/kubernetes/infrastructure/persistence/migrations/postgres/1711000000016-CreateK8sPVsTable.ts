import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
  TableIndex,
} from "typeorm";

export class CreateK8sPVsTable1711000000016 implements MigrationInterface {
  name = "CreateK8sPVsTable1711000000016";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: "kubernetes_persistent_volumes",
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
            name: "capacity",
            type: "jsonb",
            default: "'{}'",
          },
          {
            name: "access_modes",
            type: "jsonb",
            default: "'[]'",
          },
          {
            name: "reclaim_policy",
            type: "varchar",
            length: "20",
            isNullable: false,
          },
          {
            name: "storage_class_name",
            type: "varchar",
            length: "255",
            isNullable: false,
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
            name: "claim_ref",
            type: "jsonb",
            isNullable: true,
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
            name: "persistent_volume_source",
            type: "jsonb",
            default: "'{}'",
          },
          {
            name: "mount_options",
            type: "jsonb",
            isNullable: true,
          },
          {
            name: "node_affinity",
            type: "jsonb",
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

    await queryRunner.createIndex(
      "kubernetes_persistent_volumes",
      new TableIndex({
        name: "IDX_k8s_pvs_cluster_id",
        columnNames: ["cluster_id"],
      }),
    );

    await queryRunner.createIndex(
      "kubernetes_persistent_volumes",
      new TableIndex({
        name: "IDX_k8s_pvs_organization_id",
        columnNames: ["organization_id", "cluster_id"],
      }),
    );

    await queryRunner.createIndex(
      "kubernetes_persistent_volumes",
      new TableIndex({
        name: "IDX_k8s_pvs_storage_class",
        columnNames: ["storage_class_name", "cluster_id"],
      }),
    );

    await queryRunner.createIndex(
      "kubernetes_persistent_volumes",
      new TableIndex({
        name: "IDX_k8s_pvs_phase",
        columnNames: ["phase", "cluster_id"],
      }),
    );

    await queryRunner.createIndex(
      "kubernetes_persistent_volumes",
      new TableIndex({
        name: "IDX_k8s_pvs_name",
        columnNames: ["name", "cluster_id"],
      }),
    );

    await queryRunner.createForeignKey(
      "kubernetes_persistent_volumes",
      new TableForeignKey({
        name: "FK_k8s_pvs_cluster",
        columnNames: ["cluster_id"],
        referencedTableName: "kubernetes_clusters",
        referencedColumnNames: ["id"],
        onDelete: "CASCADE",
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropForeignKey(
      "kubernetes_persistent_volumes",
      "FK_k8s_pvs_cluster",
    );
    await queryRunner.dropIndex(
      "kubernetes_persistent_volumes",
      "IDX_k8s_pvs_name",
    );
    await queryRunner.dropIndex(
      "kubernetes_persistent_volumes",
      "IDX_k8s_pvs_phase",
    );
    await queryRunner.dropIndex(
      "kubernetes_persistent_volumes",
      "IDX_k8s_pvs_storage_class",
    );
    await queryRunner.dropIndex(
      "kubernetes_persistent_volumes",
      "IDX_k8s_pvs_organization_id",
    );
    await queryRunner.dropIndex(
      "kubernetes_persistent_volumes",
      "IDX_k8s_pvs_cluster_id",
    );
    await queryRunner.dropTable("kubernetes_persistent_volumes");
  }
}
