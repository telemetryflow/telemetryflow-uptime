/**
 * Create Corrective Maintenance Tables (PostgreSQL)
 * Migration range: 1723*
 */
import { Table, TableIndex, TableForeignKey, QueryRunner } from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

export class CreateCorrectiveMaintenanceTables1723000000003 extends BaseMigration {
  name = "CreateCorrectiveMaintenanceTables1723000000003";
  moduleName = "ai-intelligence";

  async up(queryRunner: QueryRunner): Promise<void> {
    // ── remediation_plans ────────────────────────────────────────────────────
    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "remediation_plans",
        columns: [
          {
            name: "id",
            type: "uuid",
            isPrimary: true,
            default: "gen_random_uuid()",
          },
          { name: "organization_id", type: "uuid", isNullable: false },
          { name: "workspace_id", type: "uuid", isNullable: true },
          {
            name: "trigger_type",
            type: "varchar",
            length: "20",
            isNullable: false,
          },
          { name: "trigger_source_id", type: "uuid", isNullable: true },
          { name: "trigger_context", type: "jsonb", isNullable: true },
          {
            name: "title",
            type: "varchar",
            length: "500",
            isNullable: false,
          },
          { name: "description", type: "text", isNullable: true },
          { name: "root_cause_hypothesis", type: "text", isNullable: true },
          {
            name: "risk_level",
            type: "varchar",
            length: "10",
            isNullable: false,
            default: "'medium'",
          },
          {
            name: "status",
            type: "varchar",
            length: "20",
            isNullable: false,
            default: "'proposed'",
          },
          {
            name: "llm_provider_id",
            type: "varchar",
            length: "100",
            isNullable: true,
          },
          {
            name: "llm_model",
            type: "varchar",
            length: "100",
            isNullable: true,
          },
          { name: "llm_tokens_used", type: "int", isNullable: true },
          { name: "llm_latency_ms", type: "int", isNullable: true },
          { name: "approved_by", type: "uuid", isNullable: true },
          { name: "approved_at", type: "timestamptz", isNullable: true },
          { name: "rejected_by", type: "uuid", isNullable: true },
          { name: "rejected_at", type: "timestamptz", isNullable: true },
          { name: "completed_at", type: "timestamptz", isNullable: true },
          { name: "failed_at", type: "timestamptz", isNullable: true },
          { name: "failure_reason", type: "text", isNullable: true },
          {
            name: "notify_on_create",
            type: "boolean",
            isNullable: false,
            default: "true",
          },
          {
            name: "created_at",
            type: "timestamptz",
            isNullable: false,
            default: "now()",
          },
          {
            name: "updated_at",
            type: "timestamptz",
            isNullable: false,
            default: "now()",
          },
          { name: "deleted_at", type: "timestamptz", isNullable: true },
        ],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "remediation_plans",
      new TableIndex({
        name: "idx_remediation_plans_org_status",
        columnNames: ["organization_id", "status"],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "remediation_plans",
      new TableIndex({
        name: "idx_remediation_plans_org_trigger_source",
        columnNames: ["organization_id", "trigger_source_id"],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "remediation_plans",
      new TableIndex({
        name: "idx_remediation_plans_org_type_created",
        columnNames: ["organization_id", "trigger_type", "created_at"],
      }),
    );

    // ── remediation_actions ──────────────────────────────────────────────────
    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "remediation_actions",
        columns: [
          {
            name: "id",
            type: "uuid",
            isPrimary: true,
            default: "gen_random_uuid()",
          },
          { name: "plan_id", type: "uuid", isNullable: false },
          {
            name: "sequence_order",
            type: "int",
            isNullable: false,
          },
          {
            name: "action_type",
            type: "varchar",
            length: "30",
            isNullable: false,
          },
          {
            name: "title",
            type: "varchar",
            length: "500",
            isNullable: false,
          },
          { name: "description", type: "text", isNullable: true },
          { name: "parameters", type: "jsonb", isNullable: true, default: "'{}'" },
          {
            name: "status",
            type: "varchar",
            length: "20",
            isNullable: false,
            default: "'pending'",
          },
          { name: "started_at", type: "timestamptz", isNullable: true },
          { name: "completed_at", type: "timestamptz", isNullable: true },
          { name: "failure_reason", type: "text", isNullable: true },
          {
            name: "created_at",
            type: "timestamptz",
            isNullable: false,
            default: "now()",
          },
          {
            name: "updated_at",
            type: "timestamptz",
            isNullable: false,
            default: "now()",
          },
        ],
        foreignKeys: [
          new TableForeignKey({
            columnNames: ["plan_id"],
            referencedTableName: "remediation_plans",
            referencedColumnNames: ["id"],
            onDelete: "CASCADE",
          }),
        ],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "remediation_actions",
      new TableIndex({
        name: "idx_remediation_actions_plan_seq",
        columnNames: ["plan_id", "sequence_order"],
      }),
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable("remediation_actions", true);
    await queryRunner.dropTable("remediation_plans", true);
  }
}
