/**
 * Notification Migration: Add Notification Template Catalog Columns
 * Timestamp: 1707000000011 (Notification module range)
 *
 * Extends `notification_templates` so the stored catalog matches the
 * Notification Templates page design (key, category, channel, default flag,
 * locale, usage counters). The pre-existing `type` column keeps acting as the
 * delivery channel (email/slack/webhook); the new columns add the catalog
 * metadata the UI reads (category grouping, default-per-category, times sent).
 */

import { QueryRunner, TableColumn, TableIndex } from "typeorm";
import { BaseMigration } from "../../../../../database/shared/BaseMigration";

export class AddNotificationTemplateCatalog1707000000011 extends BaseMigration {
  name = "AddNotificationTemplateCatalog1707000000011";
  moduleName = "notification";

  async up(queryRunner: QueryRunner): Promise<void> {
    this.log("Adding notification template catalog columns...");

    await this.addColumnIfNotExists(
      queryRunner,
      "notification_templates",
      new TableColumn({
        name: "template_key",
        type: "varchar",
        length: "120",
        isNullable: true,
      }),
    );

    await this.addColumnIfNotExists(
      queryRunner,
      "notification_templates",
      new TableColumn({
        name: "category",
        type: "varchar",
        length: "40",
        default: "'auth'",
        isNullable: false,
      }),
    );

    await this.addColumnIfNotExists(
      queryRunner,
      "notification_templates",
      new TableColumn({
        name: "is_default",
        type: "boolean",
        default: false,
        isNullable: false,
      }),
    );

    await this.addColumnIfNotExists(
      queryRunner,
      "notification_templates",
      new TableColumn({
        name: "locale",
        type: "varchar",
        length: "10",
        default: "'en'",
        isNullable: false,
      }),
    );

    await this.addColumnIfNotExists(
      queryRunner,
      "notification_templates",
      new TableColumn({
        name: "updated_by",
        type: "varchar",
        length: "255",
        isNullable: true,
      }),
    );

    await this.addColumnIfNotExists(
      queryRunner,
      "notification_templates",
      new TableColumn({
        name: "times_sent",
        type: "int",
        default: 0,
        isNullable: false,
      }),
    );

    await this.addColumnIfNotExists(
      queryRunner,
      "notification_templates",
      new TableColumn({
        name: "last_sent_at",
        type: "timestamptz",
        isNullable: true,
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "notification_templates",
      new TableIndex({
        name: "IDX_notification_templates_org_key",
        columnNames: ["organization_id", "template_key"],
      }),
    );

    await this.createIndexIfNotExists(
      queryRunner,
      "notification_templates",
      new TableIndex({
        name: "IDX_notification_templates_category",
        columnNames: ["category"],
      }),
    );

    await queryRunner.query(`
      COMMENT ON COLUMN "notification_templates"."template_key" IS 'Stable template identifier used by EmailService + UI (e.g. welcome, password-reset)'
    `);
    await queryRunner.query(`
      COMMENT ON COLUMN "notification_templates"."category" IS 'Catalog grouping: auth | security | alert | uptime | report | billing'
    `);

    this.log("Notification template catalog columns added successfully");
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    this.log("Dropping notification template catalog columns...");

    await queryRunner.dropIndex(
      "notification_templates",
      "IDX_notification_templates_category",
    );
    await queryRunner.dropIndex(
      "notification_templates",
      "IDX_notification_templates_org_key",
    );

    for (const column of [
      "last_sent_at",
      "times_sent",
      "updated_by",
      "locale",
      "is_default",
      "category",
      "template_key",
    ]) {
      if (await this.columnExists(queryRunner, "notification_templates", column)) {
        await queryRunner.dropColumn("notification_templates", column);
      }
    }

    this.log("Notification template catalog columns dropped");
  }
}
