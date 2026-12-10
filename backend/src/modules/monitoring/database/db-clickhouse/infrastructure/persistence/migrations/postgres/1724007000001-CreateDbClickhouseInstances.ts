import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableIndex,
  TableForeignKey,
} from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

export class CreateDbClickhouseInstanceMetadata1724007000001
  extends BaseMigration
  implements MigrationInterface
{
  name = "CreateDbClickhouseInstanceMetadata1724007000001";
  moduleName = "monitoring-db-clickhouse";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Creating db_clickhouse_instance_metadata table...");

    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "db_clickhouse_instance_metadata",
        columns: [
          {
            name: "id",
            type: "uuid",
            isPrimary: true,
            generationStrategy: "uuid",
            default: "uuid_generate_v4()",
          },
          { name: "instance_id", type: "uuid", isNullable: false },
          { name: "http_port", type: "integer", default: 8123 },
          { name: "native_port", type: "integer", default: 9000 },
          {
            name: "cluster_name",
            type: "varchar",
            length: "255",
            isNullable: true,
          },
          { name: "organization_id", type: "uuid", isNullable: false },
          {
            name: "created_at",
            type: "timestamptz",
            default: "now()",
          },
          {
            name: "updated_at",
            type: "timestamptz",
            default: "now()",
          },
        ],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "db_clickhouse_instance_metadata",
      new TableIndex({
        name: "IDX_db_ch_metadata_instance_id",
        columnNames: ["instance_id"],
        isUnique: true,
      }),
    );

    // Foreign keys to database_instances and organizations — only if referenced tables exist
    const hasDbInstances = await queryRunner
      .query(
        `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'database_instances')`,
      )
      .then((r) => r[0]?.exists);

    if (hasDbInstances) {
      await this.createForeignKeyIfNotExists(
        queryRunner,
        "db_clickhouse_instance_metadata",
        new TableForeignKey({
          name: "FK_db_ch_metadata_instance",
          columnNames: ["instance_id"],
          referencedTableName: "database_instances",
          referencedColumnNames: ["id"],
          onDelete: "CASCADE",
        }),
      );
    }

    const hasOrgs = await queryRunner
      .query(
        `SELECT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'organizations')`,
      )
      .then((r) => r[0]?.exists);

    if (hasOrgs) {
      await this.createForeignKeyIfNotExists(
        queryRunner,
        "db_clickhouse_instance_metadata",
        new TableForeignKey({
          name: "FK_db_ch_metadata_organization",
          columnNames: ["organization_id"],
          referencedTableName: "organizations",
          referencedColumnNames: ["organization_id"],
          onDelete: "CASCADE",
        }),
      );
    }

    this.log("db_clickhouse_instance_metadata table created successfully");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log("Dropping db_clickhouse_instance_metadata table...");
    await queryRunner.dropTable(
      "db_clickhouse_instance_metadata",
      true,
      true,
      true,
    );
    this.log("db_clickhouse_instance_metadata table dropped");
  }
}
