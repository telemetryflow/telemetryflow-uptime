/**
 * Reporting Migration: Create Reporting Tables
 * Timestamp: 1722000000001 (Reporting module range)
 *
 * Creates tables for:
 * - Report definitions (templates, schedules, recipients)
 * - Report executions (runs, results, status tracking)
 */

import { QueryRunner, Table, TableIndex, TableForeignKey } from "typeorm";
import { BaseMigration } from "../../../../../database/shared/BaseMigration";

export class CreateReportingTables1722000000001 extends BaseMigration {
  name = "CreateReportingTables1722000000001";
  moduleName = "reporting";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Creating reporting tables...");

    // Create report_definitions table
    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "report_definitions",
        columns: [
          {
            name: "id",
            type: "uuid",
            isPrimary: true,
          },
          {
            name: "organization_id",
            type: "uuid",
            isNullable: false,
          },
          {
            name: "workspace_id",
            type: "uuid",
            isNullable: true,
          },
          {
            name: "name",
            type: "varchar",
            length: "255",
            isNullable: false,
          },
          {
            name: "description",
            type: "text",
            isNullable: true,
          },
          {
            name: "type",
            type: "varchar",
            length: "50",
            isNullable: false,
          },
          {
            name: "sections",
            type: "jsonb",
            default: "'[]'",
          },
          {
            name: "schedule",
            type: "varchar",
            length: "20",
            isNullable: false,
          },
          {
            name: "schedule_config",
            type: "jsonb",
            default: "'{}'",
          },
          {
            name: "format",
            type: "varchar",
            length: "20",
            default: "'json'",
          },
          {
            name: "recipients",
            type: "jsonb",
            default: "'[]'",
          },
          {
            name: "filters",
            type: "jsonb",
            default: "'{}'",
          },
          {
            name: "enabled",
            type: "boolean",
            default: true,
          },
          {
            name: "created_by",
            type: "uuid",
            isNullable: false,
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
        ],
      }),
    );

    // Create report_executions table
    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "report_executions",
        columns: [
          {
            name: "id",
            type: "uuid",
            isPrimary: true,
          },
          {
            name: "report_definition_id",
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
            name: "period_start",
            type: "timestamptz",
            isNullable: false,
          },
          {
            name: "period_end",
            type: "timestamptz",
            isNullable: false,
          },
          {
            name: "result",
            type: "jsonb",
            isNullable: true,
          },
          {
            name: "summary",
            type: "jsonb",
            isNullable: true,
          },
          {
            name: "error",
            type: "text",
            isNullable: true,
          },
          {
            name: "execution_time_ms",
            type: "int",
            isNullable: true,
          },
          {
            name: "triggered_by",
            type: "varchar",
            length: "20",
            default: "'manual'",
          },
          {
            name: "triggered_by_user",
            type: "uuid",
            isNullable: true,
          },
          {
            name: "created_at",
            type: "timestamptz",
            default: "CURRENT_TIMESTAMP",
          },
        ],
      }),
    );

    // Foreign keys for report_definitions
    await this.createForeignKeyIfNotExists(
      queryRunner,
      "report_definitions",
      new TableForeignKey({
        name: "FK_report_definitions_organization",
        columnNames: ["organization_id"],
        referencedTableName: "organizations",
        referencedColumnNames: ["organization_id"],
        onDelete: "CASCADE",
      }),
    );

    await this.createForeignKeyIfNotExists(
      queryRunner,
      "report_definitions",
      new TableForeignKey({
        name: "FK_report_definitions_created_by",
        columnNames: ["created_by"],
        referencedTableName: "users",
        referencedColumnNames: ["id"],
        onDelete: "RESTRICT",
      }),
    );

    // Foreign keys for report_executions
    await this.createForeignKeyIfNotExists(
      queryRunner,
      "report_executions",
      new TableForeignKey({
        name: "FK_report_executions_report_definition",
        columnNames: ["report_definition_id"],
        referencedTableName: "report_definitions",
        referencedColumnNames: ["id"],
        onDelete: "CASCADE",
      }),
    );

    await this.createForeignKeyIfNotExists(
      queryRunner,
      "report_executions",
      new TableForeignKey({
        name: "FK_report_executions_organization",
        columnNames: ["organization_id"],
        referencedTableName: "organizations",
        referencedColumnNames: ["organization_id"],
        onDelete: "CASCADE",
      }),
    );

    // Indexes for report_definitions
    await this.createIndexIfNotExists(
      queryRunner,
      "report_definitions",
      new TableIndex({
        name: "IDX_report_definitions_organization_id",
        columnNames: ["organization_id"],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "report_definitions",
      new TableIndex({
        name: "IDX_report_definitions_org_enabled",
        columnNames: ["organization_id", "enabled"],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "report_definitions",
      new TableIndex({
        name: "IDX_report_definitions_org_schedule",
        columnNames: ["organization_id", "schedule"],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "report_definitions",
      new TableIndex({
        name: "IDX_report_definitions_org_type",
        columnNames: ["organization_id", "type"],
      }),
    );

    // Indexes for report_executions
    await this.createIndexIfNotExists(
      queryRunner,
      "report_executions",
      new TableIndex({
        name: "IDX_report_executions_report_definition_id",
        columnNames: ["report_definition_id"],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "report_executions",
      new TableIndex({
        name: "IDX_report_executions_organization_id",
        columnNames: ["organization_id"],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "report_executions",
      new TableIndex({
        name: "IDX_report_executions_org_status",
        columnNames: ["organization_id", "status"],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "report_executions",
      new TableIndex({
        name: "IDX_report_executions_definition_created_at",
        columnNames: ["report_definition_id", "created_at"],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "report_executions",
      new TableIndex({
        name: "IDX_report_executions_org_created_at",
        columnNames: ["organization_id", "created_at"],
      }),
    );

    // Comments
    await queryRunner.query(`
      COMMENT ON TABLE "report_definitions" IS 'Report definitions with schedules, sections, and recipient configurations'
    `);

    await queryRunner.query(`
      COMMENT ON TABLE "report_executions" IS 'Report execution history with results and status tracking'
    `);

    this.log("Reporting tables created successfully");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log("Dropping reporting tables...");
    await queryRunner.dropTable("report_executions", true, true, true);
    await queryRunner.dropTable("report_definitions", true, true, true);
    this.log("Reporting tables dropped");
  }
}
