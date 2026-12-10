import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableForeignKey,
  TableIndex,
} from "typeorm";

export class CreateK8sEventsTable1711000000020 implements MigrationInterface {
  name = "CreateK8sEventsTable1711000000020";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: "kubernetes_events",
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
          { name: "type", type: "varchar", length: "20", isNullable: false },
          { name: "reason", type: "varchar", length: "255", isNullable: false },
          { name: "message", type: "text", isNullable: false },
          { name: "source", type: "varchar", length: "255", isNullable: false },
          {
            name: "involved_kind",
            type: "varchar",
            length: "100",
            isNullable: false,
          },
          {
            name: "involved_name",
            type: "varchar",
            length: "255",
            isNullable: false,
          },
          {
            name: "namespace",
            type: "varchar",
            length: "255",
            isNullable: true,
          },
          { name: "count", type: "integer", default: 1 },
          { name: "first_timestamp", type: "timestamp", isNullable: false },
          { name: "last_timestamp", type: "timestamp", isNullable: false },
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
      "kubernetes_events",
      new TableIndex({
        name: "IDX_k8s_events_cluster_id",
        columnNames: ["cluster_id"],
      }),
    );
    await queryRunner.createIndex(
      "kubernetes_events",
      new TableIndex({
        name: "IDX_k8s_events_namespace_id",
        columnNames: ["namespace_id", "cluster_id"],
      }),
    );
    await queryRunner.createIndex(
      "kubernetes_events",
      new TableIndex({
        name: "IDX_k8s_events_type",
        columnNames: ["type", "cluster_id"],
      }),
    );
    await queryRunner.createIndex(
      "kubernetes_events",
      new TableIndex({
        name: "IDX_k8s_events_involved",
        columnNames: ["involved_kind", "involved_name", "cluster_id"],
      }),
    );
    await queryRunner.createIndex(
      "kubernetes_events",
      new TableIndex({
        name: "IDX_k8s_events_last_timestamp",
        columnNames: ["last_timestamp", "cluster_id"],
      }),
    );

    await queryRunner.createForeignKey(
      "kubernetes_events",
      new TableForeignKey({
        name: "FK_k8s_events_cluster",
        columnNames: ["cluster_id"],
        referencedTableName: "kubernetes_clusters",
        referencedColumnNames: ["id"],
        onDelete: "CASCADE",
      }),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropForeignKey(
      "kubernetes_events",
      "FK_k8s_events_cluster",
    );
    await queryRunner.dropIndex(
      "kubernetes_events",
      "IDX_k8s_events_last_timestamp",
    );
    await queryRunner.dropIndex("kubernetes_events", "IDX_k8s_events_involved");
    await queryRunner.dropIndex("kubernetes_events", "IDX_k8s_events_type");
    await queryRunner.dropIndex(
      "kubernetes_events",
      "IDX_k8s_events_namespace_id",
    );
    await queryRunner.dropIndex(
      "kubernetes_events",
      "IDX_k8s_events_cluster_id",
    );
    await queryRunner.dropTable("kubernetes_events");
  }
}
