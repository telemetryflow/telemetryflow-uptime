import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableIndex,
  TableForeignKey,
} from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

export class CreateTsdbJobSnapshots1724009000003
  extends BaseMigration
  implements MigrationInterface
{
  name = "CreateTsdbJobSnapshots1724009000003";
  moduleName = "monitoring-db-timescaledb";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Creating tsdb_job_snapshots table...");

    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "tsdb_job_snapshots",
        columns: [
          {
            name: "id",
            type: "uuid",
            isPrimary: true,
            generationStrategy: "uuid",
            default: "uuid_generate_v4()",
          },
          { name: "instance_id", type: "uuid", isNullable: false },
          { name: "job_id", type: "integer", isNullable: false },
          { name: "application_name", type: "varchar", length: "255", isNullable: false },
          { name: "schedule_interval", type: "varchar", length: "100", isNullable: true },
          { name: "max_runtime", type: "varchar", length: "100", isNullable: true },
          {
            name: "last_run_status",
            type: "enum",
            enum: ["successful", "running", "failed", "scheduled", "cancelled"],
            default: "'scheduled'",
          },
          { name: "last_run_started_at", type: "timestamptz", isNullable: true },
          { name: "last_run_finished_at", type: "timestamptz", isNullable: true },
          { name: "last_successful_run", type: "timestamptz", isNullable: true },
          { name: "total_runs", type: "integer", default: 0 },
          { name: "total_failures", type: "integer", default: 0 },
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
      "tsdb_job_snapshots",
      new TableIndex({
        name: "IDX_tsdb_job_instance_id",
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
        "tsdb_job_snapshots",
        new TableForeignKey({
          name: "FK_tsdb_job_instance",
          columnNames: ["instance_id"],
          referencedTableName: "tsdb_instances",
          referencedColumnNames: ["id"],
          onDelete: "CASCADE",
        }),
      );
    }

    this.log("tsdb_job_snapshots table created successfully");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log("Dropping tsdb_job_snapshots table...");
    await queryRunner.dropTable("tsdb_job_snapshots", true, true, true);
    this.log("tsdb_job_snapshots table dropped");
  }
}
