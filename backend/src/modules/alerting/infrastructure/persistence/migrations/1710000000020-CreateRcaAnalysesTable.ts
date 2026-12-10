/**
 * Alerting Migration: Create RcaAnalyses Table
 * Timestamp: 1710000000020 (Alerting module range)
 *
 * Creates table for:
 * - rca_analyses: LLM-generated root cause analyses per alert incident
 */

import { QueryRunner, Table, TableIndex, TableForeignKey } from "typeorm";
import { BaseMigration } from "../../../../../database/shared/BaseMigration";

export class CreateRcaAnalysesTable1710000000020 extends BaseMigration {
  name = "CreateRcaAnalysesTable1710000000020";
  moduleName = "alerting";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Creating rca_analyses table...");

    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "rca_analyses",
        columns: [
          {
            name: "id",
            type: "uuid",
            isPrimary: true,
          },
          {
            name: "incident_id",
            type: "uuid",
            isNullable: false,
          },
          {
            name: "organization_id",
            type: "uuid",
            isNullable: false,
          },
          {
            name: "status",
            type: "varchar",
            length: "20",
            default: "'pending'",
          },
          {
            name: "analysis_type",
            type: "varchar",
            length: "10",
            default: "'manual'",
          },
          {
            name: "content",
            type: "text",
            isNullable: true,
          },
          {
            name: "model",
            type: "varchar",
            length: "100",
            isNullable: true,
          },
          {
            name: "prompt_tokens",
            type: "int",
            isNullable: true,
          },
          {
            name: "completion_tokens",
            type: "int",
            isNullable: true,
          },
          {
            name: "error",
            type: "text",
            isNullable: true,
          },
          {
            name: "generated_at",
            type: "timestamptz",
            isNullable: true,
          },
          {
            name: "created_at",
            type: "timestamptz",
            default: "CURRENT_TIMESTAMP",
          },
          {
            name: "updated_at",
            type: "timestamptz",
            default: "CURRENT_TIMESTAMP",
          },
          {
            name: "deleted_at",
            type: "timestamptz",
            isNullable: true,
          },
        ],
      }),
    );

    await this.createForeignKeyIfNotExists(
      queryRunner,
      "rca_analyses",
      new TableForeignKey({
        name: "FK_rca_analyses_organization",
        columnNames: ["organization_id"],
        referencedTableName: "organizations",
        referencedColumnNames: ["organization_id"],
        onDelete: "CASCADE",
      }),
    );

    await this.createForeignKeyIfNotExists(
      queryRunner,
      "rca_analyses",
      new TableForeignKey({
        name: "FK_rca_analyses_incident",
        columnNames: ["incident_id"],
        referencedTableName: "alert_instances",
        referencedColumnNames: ["id"],
        onDelete: "CASCADE",
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "rca_analyses",
      new TableIndex({
        name: "IDX_rca_analyses_org_incident",
        columnNames: ["organization_id", "incident_id"],
      }),
    );

    // One completed (non-deleted) RCA per incident — in-flight/failed attempts
    // do not consume the slot so retries remain possible.
    await this.createIndexIfNotExists(
      queryRunner,
      "rca_analyses",
      new TableIndex({
        name: "UQ_rca_analyses_incident_completed",
        columnNames: ["incident_id"],
        isUnique: true,
        where: "status = 'completed' AND deleted_at IS NULL",
      }),
    );

    await queryRunner.query(`
      COMMENT ON TABLE "rca_analyses" IS 'LLM-generated root cause analyses for alert incidents'
    `);

    this.log("rca_analyses table created successfully");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log("Dropping rca_analyses table...");
    await queryRunner.dropTable("rca_analyses", true, true, true);
    this.log("rca_analyses table dropped");
  }
}
