import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableIndex,
  TableForeignKey,
} from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

export class CreateTsdbHypertableSnapshots1724009000002
  extends BaseMigration
  implements MigrationInterface
{
  name = "CreateTsdbHypertableSnapshots1724009000002";
  moduleName = "monitoring-db-timescaledb";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Creating tsdb_hypertable_snapshots table...");

    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "tsdb_hypertable_snapshots",
        columns: [
          {
            name: "id",
            type: "uuid",
            isPrimary: true,
            generationStrategy: "uuid",
            default: "uuid_generate_v4()",
          },
          { name: "instance_id", type: "uuid", isNullable: false },
          { name: "hypertable_schema", type: "varchar", length: "255", isNullable: false },
          { name: "hypertable_name", type: "varchar", length: "255", isNullable: false },
          { name: "num_chunks", type: "integer", default: 0 },
          { name: "uncompressed_chunk_count", type: "integer", default: 0 },
          { name: "compressed_chunk_count", type: "integer", default: 0 },
          { name: "total_size_bytes", type: "bigint", default: 0 },
          { name: "uncompressed_total_bytes", type: "bigint", default: 0 },
          { name: "compressed_total_bytes", type: "bigint", default: 0 },
          { name: "compression_ratio", type: "float", default: 1.0 },
          { name: "is_compression_enabled", type: "boolean", default: false },
          { name: "chunk_interval", type: "varchar", length: "100", isNullable: true },
          {
            name: "created_at",
            type: "timestamptz",
            default: "now()",
          },
        ],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "tsdb_hypertable_snapshots",
      new TableIndex({
        name: "IDX_tsdb_hypertable_instance_id",
        columnNames: ["instance_id"],
      }),
    );

    const hasTsdbInstances = await queryRunner
      .query(
        `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'tsdb_instances')`,
      )
      .then((r) => r[0]?.exists);

    if (hasTsdbInstances) {
      await this.createForeignKeyIfNotExists(
        queryRunner,
        "tsdb_hypertable_snapshots",
        new TableForeignKey({
          name: "FK_tsdb_hypertable_instance",
          columnNames: ["instance_id"],
          referencedTableName: "tsdb_instances",
          referencedColumnNames: ["id"],
          onDelete: "CASCADE",
        }),
      );
    }

    this.log("tsdb_hypertable_snapshots table created successfully");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log("Dropping tsdb_hypertable_snapshots table...");
    await queryRunner.dropTable("tsdb_hypertable_snapshots", true, true, true);
    this.log("tsdb_hypertable_snapshots table dropped");
  }
}
