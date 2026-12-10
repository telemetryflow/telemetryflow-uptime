/**
 * Notification Migration: Seed Notification Template Catalog (system data)
 * Timestamp: 1707000000012 (runs AFTER 1707000000011 adds the catalog columns)
 *
 * The 34 notification templates are SYSTEM data that must exist in EVERY
 * environment. Production deploys run migrations but often skip `db:seed`, which
 * left the Notification Templates page empty in deploy. Populating the catalog
 * from a migration guarantees it is present wherever migrations run.
 *
 * Uses the SAME shared routine as the seed (`upsertTemplateCatalog`) reading the
 * same `.hbs` bodies + `TEMPLATE_CATALOG`, so the migration and the seed can
 * never drift. Fully idempotent (upsert keyed on template_key + is_system), so
 * it is safe alongside the seed and safe to re-run.
 */

import { QueryRunner } from "typeorm";
import * as path from "path";
import { BaseMigration } from "../../../../../database/shared/BaseMigration";
import { TEMPLATE_CATALOG } from "../seeds/catalog";
import { upsertTemplateCatalog } from "../seeds/catalog/upsertCatalog";

export class SeedNotificationTemplateCatalog1707000000012 extends BaseMigration {
  name = "SeedNotificationTemplateCatalog1707000000012";
  moduleName = "notification";

  async up(queryRunner: QueryRunner): Promise<void> {
    // Guard: the catalog columns from 1707000000011 must exist first.
    const hasCatalogColumns = await this.columnExists(
      queryRunner,
      "notification_templates",
      "template_key",
    );
    if (!hasCatalogColumns) {
      this.log(
        "notification_templates is missing catalog columns — run 1707000000011 first; skipping catalog seed.",
      );
      return;
    }

    this.log("Populating notification template catalog (system data)...");

    // Resolves to .../infrastructure/templates in both src (ts-node) and dist.
    const templatesDir = path.join(__dirname, "../../templates");

    const result = await upsertTemplateCatalog(
      (sql, params) => queryRunner.query(sql, params as unknown[]),
      templatesDir,
      (message) => this.log(message),
    );

    this.log(
      `Notification template catalog populated: ${result.created} created, ` +
        `${result.updated} updated, ${result.skipped} skipped, ${result.purged} legacy purged ` +
        `(${TEMPLATE_CATALOG.length} total).`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    const keys = TEMPLATE_CATALOG.map((entry) => entry.key);
    if (keys.length === 0) return;

    const placeholders = keys.map((_, i) => `$${i + 1}`).join(", ");
    await queryRunner.query(
      `DELETE FROM notification_templates WHERE is_system = true AND template_key IN (${placeholders})`,
      keys,
    );
    this.log(`Removed ${keys.length} system template(s) from the catalog.`);
  }
}
