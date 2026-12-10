/**
 * Alerting Migration: Create Postmortems Table
 * Timestamp: 1710000000021 (Alerting module range)
 *
 * Creates table for:
 * - postmortems: post-incident postmortem documents (one per alert incident)
 */

import { QueryRunner, Table, TableIndex, TableForeignKey } from "typeorm";
import { BaseMigration } from "../../../../../database/shared/BaseMigration";

export class CreatePostmortemsTable1710000000021 extends BaseMigration {
  name = "CreatePostmortemsTable1710000000021";
  moduleName = "alerting";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Creating postmortems table...");

    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "postmortems",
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
            name: "title",
            type: "varchar",
            length: "255",
            isNullable: false,
          },
          {
            name: "status",
            type: "varchar",
            length: "20",
            default: "'draft'",
          },
          {
            name: "summary",
            type: "text",
            isNullable: true,
          },
          {
            name: "impact",
            type: "text",
            isNullable: true,
          },
          {
            name: "detection",
            type: "text",
            isNullable: true,
          },
          {
            name: "response",
            type: "text",
            isNullable: true,
          },
          {
            name: "timeline",
            type: "jsonb",
            default: "'[]'",
          },
          {
            name: "root_cause",
            type: "text",
            isNullable: true,
          },
          {
            name: "lessons_learned",
            type: "text",
            isNullable: true,
          },
          {
            name: "action_items",
            type: "jsonb",
            default: "'[]'",
          },
          {
            name: "rca_analysis_id",
            type: "uuid",
            isNullable: true,
          },
          {
            name: "created_by_id",
            type: "uuid",
            isNullable: false,
          },
          {
            name: "reviewed_by_id",
            type: "uuid",
            isNullable: true,
          },
          {
            name: "published_at",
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
      "postmortems",
      new TableForeignKey({
        name: "FK_postmortems_organization",
        columnNames: ["organization_id"],
        referencedTableName: "organizations",
        referencedColumnNames: ["organization_id"],
        onDelete: "CASCADE",
      }),
    );

    await this.createForeignKeyIfNotExists(
      queryRunner,
      "postmortems",
      new TableForeignKey({
        name: "FK_postmortems_incident",
        columnNames: ["incident_id"],
        referencedTableName: "alert_instances",
        referencedColumnNames: ["id"],
        onDelete: "CASCADE",
      }),
    );

    await this.createForeignKeyIfNotExists(
      queryRunner,
      "postmortems",
      new TableForeignKey({
        name: "FK_postmortems_rca_analysis",
        columnNames: ["rca_analysis_id"],
        referencedTableName: "rca_analyses",
        referencedColumnNames: ["id"],
        onDelete: "SET NULL",
      }),
    );

    await this.createForeignKeyIfNotExists(
      queryRunner,
      "postmortems",
      new TableForeignKey({
        name: "FK_postmortems_created_by",
        columnNames: ["created_by_id"],
        referencedTableName: "users",
        referencedColumnNames: ["id"],
        onDelete: "RESTRICT",
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "postmortems",
      new TableIndex({
        name: "IDX_postmortems_org_status",
        columnNames: ["organization_id", "status"],
      }),
    );

    // One live (non-deleted) postmortem per incident.
    await this.createIndexIfNotExists(
      queryRunner,
      "postmortems",
      new TableIndex({
        name: "UQ_postmortems_incident",
        columnNames: ["incident_id"],
        isUnique: true,
        where: "deleted_at IS NULL",
      }),
    );

    await queryRunner.query(`
      COMMENT ON TABLE "postmortems" IS 'Post-incident postmortem documents for alert incidents'
    `);

    this.log("postmortems table created successfully");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log("Dropping postmortems table...");
    await queryRunner.dropTable("postmortems", true, true, true);
    this.log("postmortems table dropped");
  }
}
