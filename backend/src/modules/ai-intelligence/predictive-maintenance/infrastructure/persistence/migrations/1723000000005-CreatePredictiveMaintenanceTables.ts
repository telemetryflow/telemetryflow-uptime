import { Table, TableIndex, QueryRunner } from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

export class CreatePredictiveMaintenanceTables1723000000005 extends BaseMigration {
  name = "CreatePredictiveMaintenanceTables1723000000005";
  moduleName = "ai-intelligence";

  async up(queryRunner: QueryRunner): Promise<void> {
    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "prediction_models",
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
          { name: "description", type: "text", isNullable: true },
          { name: "resource_type", type: "varchar", length: "20", isNullable: false },
          {
            name: "algorithm",
            type: "varchar",
            length: "30",
            isNullable: false,
            default: "'linear-regression'",
          },
          {
            name: "horizons",
            type: "jsonb",
            isNullable: false,
            default: `'["1h","6h","24h"]'`,
          },
          {
            name: "lookback_multiplier",
            type: "decimal",
            precision: 4,
            scale: 2,
            isNullable: false,
            default: "2.0",
          },
          {
            name: "alert_threshold",
            type: "decimal",
            precision: 4,
            scale: 3,
            isNullable: false,
            default: "0.9",
          },
          {
            name: "holt_winters_config",
            type: "jsonb",
            isNullable: false,
            default: `'{"alpha":0.3,"beta":0.1,"gamma":0.1}'`,
          },
          {
            name: "notification_channel_ids",
            type: "jsonb",
            isNullable: false,
            default: "'[]'",
          },
          {
            name: "is_enabled",
            type: "boolean",
            isNullable: false,
            default: "true",
          },
          {
            name: "state",
            type: "varchar",
            length: "20",
            isNullable: false,
            default: "'initializing'",
          },
          { name: "last_evaluated_at", type: "timestamptz", isNullable: true },
          { name: "error_message", type: "text", isNullable: true },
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
      "prediction_models",
      new TableIndex({
        name: "uq_prediction_models_org_name_active",
        columnNames: ["organization_id", "name"],
        isUnique: true,
        where: "deleted_at IS NULL",
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "prediction_models",
      new TableIndex({
        name: "idx_prediction_models_org_id",
        columnNames: ["organization_id"],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "prediction_models",
      new TableIndex({
        name: "idx_prediction_models_resource_type",
        columnNames: ["resource_type"],
      }),
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable("prediction_models", true);
  }
}
