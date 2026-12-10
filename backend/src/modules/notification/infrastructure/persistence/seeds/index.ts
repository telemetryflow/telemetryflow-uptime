import { Logger } from "@nestjs/common";
import { DataSource } from "typeorm";
import { BaseSeed } from "@/database/shared/BaseSeed";
import * as path from "path";
import { TEMPLATE_CATALOG } from "./catalog";
import { upsertTemplateCatalog } from "./catalog/upsertCatalog";

/**
 * Notification Module Seeds
 *
 * Seeds the system notification-template CATALOG that backs the "Notification
 * Templates" page. Each row mirrors a real Handlebars template shipped in
 * `infrastructure/templates/*.hbs` (loaded by EmailService) — the stored `body`
 * is the ACTUAL rendered template source, so the catalog, the UI preview, and
 * the emails TelemetryFlow actually sends stay in lock-step.
 *
 * The catalog data is split per feature-module category under `./catalog/`
 * (auth, security, alert, uptime, report, billing); this file only owns the
 * seeding mechanics (read .hbs body from disk → upsert by template_key).
 *
 * Coverage is NOT limited to monitoring/uptime alerts — it spans every
 * transactional email activity: verification, welcome, password reset / change /
 * reminder, email OTP, MFA, login + login-anomaly + new-login alerts, account
 * lockout, administrator deactivation, user invitation, security alerts,
 * generic + metrics/logs/traces signal alerts, incident postmortem / RCA,
 * uptime up/down + reports, daily/weekly/monthly reports, API-key expiry, and
 * subscription + payment billing lifecycle emails.
 *
 * Brand: TFO = Telemetri Data (TDID) only.
 */

export class NotificationTemplatesSeed extends BaseSeed {
  name = "NotificationTemplatesSeed";
  moduleName = "notification";
  order = 1;

  private readonly logger = new Logger(NotificationTemplatesSeed.name);
  private readonly templatesDir = path.join(__dirname, "../../templates");

  async run(dataSource: DataSource): Promise<void> {
    this.logger.log("Seeding notification template catalog...");

    const tableExists = await dataSource.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_name = 'notification_templates'
      ) AS "exists"
    `);
    if (!tableExists[0]?.exists) {
      this.logger.warn(
        "notification_templates table does not exist yet. Run migrations first.",
      );
      return;
    }

    // Guard: the catalog columns must exist (migration 1707000000011).
    const hasCatalogColumns = await dataSource.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.columns
        WHERE table_name = 'notification_templates' AND column_name = 'template_key'
      ) AS "exists"
    `);
    if (!hasCatalogColumns[0]?.exists) {
      this.logger.warn(
        "notification_templates is missing catalog columns. Run migration 1707000000011 first.",
      );
      return;
    }

    // Idempotent upsert via the shared routine (same one the deploy migration
    // 1707000000012 uses) so the seed and the migration can never drift.
    const result = await upsertTemplateCatalog(
      (sql, params) => dataSource.query(sql, params as unknown[]),
      this.templatesDir,
      (message) => this.logger.log(message),
    );

    if (result.purged > 0) {
      this.logger.log(`Removed ${result.purged} legacy system template(s) without a key.`);
    }
    this.logger.log(
      `Notification template catalog seeded: ${result.created} created, ${result.updated} updated, ${result.skipped} skipped (${TEMPLATE_CATALOG.length} total).`,
    );
  }
}

export const NotificationSeeds = [NotificationTemplatesSeed];

export async function runNotificationSeeds(
  dataSource: DataSource,
): Promise<void> {
  const logger = new Logger("NotificationSeed");
  logger.log("Running Notification Module Seeds");

  for (const SeedClass of NotificationSeeds) {
    const seed = new SeedClass();
    await seed.run(dataSource);
  }

  logger.log("Notification Module Seeds Complete");
}
