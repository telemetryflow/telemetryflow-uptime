/**
 * Create Anomaly Detection Tables (PostgreSQL)
 * Migration range: 1723*
 */
import { Table, TableIndex, QueryRunner } from "typeorm";
import { BaseMigration } from "@/database/shared/BaseMigration";

export class CreateAnomalyDetectionTables1723000000001 extends BaseMigration {
  name = "CreateAnomalyDetectionTables1723000000001";
  moduleName = "ai-intelligence";

  async up(queryRunner: QueryRunner): Promise<void> {
    await this.createTableIfNotExists(
      queryRunner,
      new Table({
        name: "detection_rules",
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
            name: "metric_name",
            type: "varchar",
            length: "255",
            isNullable: false,
          },
          {
            name: "signal_type",
            type: "varchar",
            length: "50",
            isNullable: false,
            default: "'metric'",
          },
          {
            name: "detection_method",
            type: "varchar",
            length: "50",
            isNullable: false,
            default: "'z-score'",
          },
          {
            name: "lookback_weeks",
            type: "int",
            isNullable: false,
            default: "4",
          },
          {
            name: "temporal_segmentation",
            type: "boolean",
            isNullable: false,
            default: "true",
          },
          {
            name: "warning_sigma",
            type: "float",
            isNullable: false,
            default: "3.0",
          },
          {
            name: "critical_sigma",
            type: "float",
            isNullable: false,
            default: "5.0",
          },
          {
            name: "min_data_points",
            type: "int",
            isNullable: false,
            default: "30",
          },
          {
            name: "stddev_floor",
            type: "float",
            isNullable: false,
            default: "0.001",
          },
          {
            name: "create_alert_on_anomaly",
            type: "boolean",
            isNullable: false,
            default: "true",
          },
          {
            name: "state",
            type: "varchar",
            length: "50",
            isNullable: false,
            default: "'initializing'",
          },
          {
            name: "baseline_status",
            type: "varchar",
            length: "50",
            isNullable: false,
            default: "'pending'",
          },
          { name: "last_evaluated_at", type: "timestamptz", isNullable: true },
          { name: "last_error_message", type: "text", isNullable: true },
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

    // Unique index: (organization_id, name) where deleted_at IS NULL
    await this.createIndexIfNotExists(
      queryRunner,
      "detection_rules",
      new TableIndex({
        name: "uq_detection_rules_org_name_active",
        columnNames: ["organization_id", "name"],
        isUnique: true,
        where: "deleted_at IS NULL",
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "detection_rules",
      new TableIndex({
        name: "idx_detection_rules_org_state",
        columnNames: ["organization_id", "state"],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "detection_rules",
      new TableIndex({
        name: "idx_detection_rules_org_baseline",
        columnNames: ["organization_id", "baseline_status"],
      }),
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable("detection_rules", true);
  }
}
