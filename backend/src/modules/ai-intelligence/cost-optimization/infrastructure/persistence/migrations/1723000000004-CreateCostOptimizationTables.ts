import { Table, TableIndex, QueryRunner } from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

export class CreateCostOptimizationTables1723000000004 extends BaseMigration {
  name = "CreateCostOptimizationTables1723000000004";
  moduleName = "ai-intelligence";

  async up(queryRunner: QueryRunner): Promise<void> {
    // cloud_accounts
    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "cloud_accounts",
        columns: [
          {
            name: "id",
            type: "uuid",
            isPrimary: true,
            default: "gen_random_uuid()",
          },
          { name: "organization_id", type: "uuid", isNullable: false },
          { name: "workspace_id", type: "uuid", isNullable: true },
          { name: "name", type: "varchar", length: "255", isNullable: false },
          {
            name: "provider",
            type: "varchar",
            length: "30",
            isNullable: false,
          },
          {
            name: "account_identifier",
            type: "varchar",
            length: "255",
            isNullable: true,
          },
          { name: "credentials", type: "jsonb", isNullable: false },
          {
            name: "sync_config",
            type: "jsonb",
            isNullable: false,
            default: "'{}'",
          },
          {
            name: "status",
            type: "varchar",
            length: "20",
            isNullable: false,
            default: "'pending'",
          },
          { name: "last_sync_at", type: "timestamptz", isNullable: true },
          { name: "last_sync_error", type: "text", isNullable: true },
          {
            name: "consecutive_sync_failures",
            type: "int",
            isNullable: false,
            default: "0",
          },
          {
            name: "is_enabled",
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
      "cloud_accounts",
      new TableIndex({
        name: "uq_cloud_accounts_org_name_active",
        columnNames: ["organization_id", "name"],
        isUnique: true,
        where: "deleted_at IS NULL",
      }),
    );
    await this.createIndexIfNotExists(
      queryRunner,
      "cloud_accounts",
      new TableIndex({
        name: "idx_cloud_accounts_org_provider",
        columnNames: ["organization_id", "provider"],
      }),
    );
    await this.createIndexIfNotExists(
      queryRunner,
      "cloud_accounts",
      new TableIndex({
        name: "idx_cloud_accounts_org_status",
        columnNames: ["organization_id", "status"],
      }),
    );

    // cost_budgets
    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "cost_budgets",
        columns: [
          {
            name: "id",
            type: "uuid",
            isPrimary: true,
            default: "gen_random_uuid()",
          },
          { name: "organization_id", type: "uuid", isNullable: false },
          { name: "workspace_id", type: "uuid", isNullable: true },
          { name: "name", type: "varchar", length: "255", isNullable: false },
          {
            name: "amount",
            type: "decimal",
            precision: 14,
            scale: 2,
            isNullable: false,
          },
          {
            name: "currency",
            type: "varchar",
            length: "3",
            isNullable: false,
            default: "'USD'",
          },
          { name: "period", type: "varchar", length: "20", isNullable: false },
          { name: "scope", type: "jsonb", isNullable: false, default: "'{}'" },
          {
            name: "thresholds",
            type: "jsonb",
            isNullable: false,
            default:
              '\'[{"level":"warning","percentage":80},{"level":"critical","percentage":100}]\'',
          },
          {
            name: "status",
            type: "varchar",
            length: "20",
            isNullable: false,
            default: "'ok'",
          },
          {
            name: "current_spend",
            type: "decimal",
            precision: 14,
            scale: 2,
            isNullable: false,
            default: "0",
          },
          { name: "last_evaluated_at", type: "timestamptz", isNullable: true },
          {
            name: "is_enabled",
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
      "cost_budgets",
      new TableIndex({
        name: "idx_cost_budgets_org_period",
        columnNames: ["organization_id", "period"],
      }),
    );
    await this.createIndexIfNotExists(
      queryRunner,
      "cost_budgets",
      new TableIndex({
        name: "idx_cost_budgets_org_status",
        columnNames: ["organization_id", "status"],
      }),
    );

    // cost_recommendations
    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "cost_recommendations",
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
            name: "category",
            type: "varchar",
            length: "30",
            isNullable: false,
          },
          { name: "title", type: "varchar", length: "500", isNullable: false },
          { name: "description", type: "text", isNullable: true },
          {
            name: "estimated_monthly_savings",
            type: "decimal",
            precision: 14,
            scale: 2,
            isNullable: true,
          },
          {
            name: "confidence_score",
            type: "decimal",
            precision: 3,
            scale: 2,
            isNullable: true,
          },
          { name: "provider", type: "varchar", length: "30", isNullable: true },
          {
            name: "affected_resources",
            type: "jsonb",
            isNullable: false,
            default: "'[]'",
          },
          {
            name: "status",
            type: "varchar",
            length: "20",
            isNullable: false,
            default: "'open'",
          },
          { name: "llm_analysis_id", type: "uuid", isNullable: true },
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
      "cost_recommendations",
      new TableIndex({
        name: "idx_cost_recommendations_org_category",
        columnNames: ["organization_id", "category"],
      }),
    );
    await this.createIndexIfNotExists(
      queryRunner,
      "cost_recommendations",
      new TableIndex({
        name: "idx_cost_recommendations_org_status",
        columnNames: ["organization_id", "status"],
      }),
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable("cost_recommendations", true);
    await queryRunner.dropTable("cost_budgets", true);
    await queryRunner.dropTable("cloud_accounts", true);
  }
}
