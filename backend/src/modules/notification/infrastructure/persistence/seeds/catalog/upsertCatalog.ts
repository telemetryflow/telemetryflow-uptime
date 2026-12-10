import * as fs from "fs";
import * as path from "path";
import { v4 as uuidv4 } from "uuid";
import { TEMPLATE_CATALOG } from "./index";

/**
 * Shared notification-template-catalog upsert.
 *
 * Single source of truth for populating the 34 system templates, used by BOTH:
 *  - the seed (`NotificationTemplatesSeed`) — dev / `pnpm db:seed`, and
 *  - the migration (`SeedNotificationTemplateCatalog1707000000012`) — so the
 *    catalog is guaranteed in EVERY environment that runs migrations (prod).
 *
 * Each row's `body` is read from the live `.hbs` on disk (same file EmailService
 * renders) so the catalog, the UI preview, and the sent email never drift. The
 * upsert is idempotent (keyed on `template_key` + `is_system`), so running the
 * seed and the migration both — or re-running either — is safe.
 *
 * `exec` abstracts the SQL runner so the same routine works with a TypeORM
 * `DataSource.query` (seed) and a `QueryRunner.query` (migration).
 */
export type SqlExec = (sql: string, params?: unknown[]) => Promise<unknown>;

export interface UpsertCatalogResult {
  created: number;
  updated: number;
  skipped: number;
  purged: number;
}

// Deterministic editors + base date so re-runs don't churn rows/timestamps.
const EDITORS = [
  "administrator.telemetryflow@telemetryflow.id",
  "developer.telemetryflow@telemetryflow.id",
  "superadmin.telemetryflow@telemetryflow.id",
];
const BASE_MS = new Date("2026-11-26T11:00:00Z").getTime();
const HOUR = 3_600_000;

/** Read the live `.hbs` source for a template key, or null if absent. */
function readTemplateBody(templatesDir: string, key: string): string | null {
  const file = path.join(templatesDir, `${key}.hbs`);
  try {
    if (!fs.existsSync(file)) return null;
    return fs.readFileSync(file, "utf-8");
  } catch {
    return null;
  }
}

export async function upsertTemplateCatalog(
  exec: SqlExec,
  templatesDir: string,
  log: (message: string) => void = () => undefined,
): Promise<UpsertCatalogResult> {
  // PER-ORG catalog: every organization owns its own copy of the catalog so the
  // Templates page is populated for each org (the previous global/NULL-org rows
  // were invisible to the per-org list and left the page empty). Purge the legacy
  // global system templates (template_key NULL legacy AND the org-less catalog
  // rows); the per-org upsert below rebuilds the catalog for each org. Idempotent.
  const purgedLegacy = (await exec(
    `DELETE FROM notification_templates WHERE is_system = true AND template_key IS NULL`,
  )) as unknown[];
  const purgedGlobal = (await exec(
    `DELETE FROM notification_templates WHERE is_system = true AND organization_id IS NULL`,
  )) as unknown[];
  const purgedCount =
    (Array.isArray(purgedLegacy) ? purgedLegacy.length : 0) +
    (Array.isArray(purgedGlobal) ? purgedGlobal.length : 0);

  const orgRows = (await exec(
    `SELECT organization_id FROM organizations WHERE deleted_at IS NULL ORDER BY created_at ASC`,
  )) as Array<{ organization_id: string }>;

  let created = 0;
  let updated = 0;
  let skipped = 0;

  for (const org of orgRows) {
    const orgId = org.organization_id;

    for (let i = 0; i < TEMPLATE_CATALOG.length; i++) {
      const entry = TEMPLATE_CATALOG[i];
      const body = readTemplateBody(templatesDir, entry.key);
      if (body == null) {
        log(`Template file not found for "${entry.key}" — skipping`);
        skipped++;
        continue;
      }

      const updatedBy = EDITORS[i % EDITORS.length];
      const lastSentAt =
        entry.lastSentHoursAgo == null
          ? null
          : new Date(BASE_MS - entry.lastSentHoursAgo * HOUR).toISOString();

      // Idempotency key is (template_key, organization_id): one row per key per org.
      const existing = (await exec(
        `SELECT id FROM notification_templates WHERE template_key = $1 AND organization_id = $2`,
        [entry.key, orgId],
      )) as Array<{ id: string }>;

      if (Array.isArray(existing) && existing.length > 0) {
        await exec(
          `UPDATE notification_templates SET
             name = $2, type = $3, category = $4, subject = $5, body = $6,
             variables = $7, is_default = $8, enabled = $9, locale = $10,
             updated_by = $11, times_sent = $12, last_sent_at = $13, updated_at = NOW()
           WHERE id = $1`,
          [
            existing[0].id,
            entry.name,
            entry.channel,
            entry.category,
            entry.subject,
            body,
            JSON.stringify(entry.variables),
            entry.isDefault,
            entry.enabled,
            "en",
            updatedBy,
            entry.timesSent,
            lastSentAt,
          ],
        );
        updated++;
        continue;
      }

      await exec(
        `INSERT INTO notification_templates (
           id, organization_id, name, template_key, type, category, subject, body,
           variables, is_system, is_default, enabled, locale, updated_by,
           times_sent, last_sent_at, created_at, updated_at
         ) VALUES (
           $1, $2, $3, $4, $5, $6, $7, $8, $9, true, $10, $11, $12, $13, $14, $15, NOW(), NOW()
         )`,
        [
          uuidv4(),
          orgId,
          entry.name,
          entry.key,
          entry.channel,
          entry.category,
          entry.subject,
          body,
          JSON.stringify(entry.variables),
          entry.isDefault,
          entry.enabled,
          "en",
          updatedBy,
          entry.timesSent,
          lastSentAt,
        ],
      );
      created++;
    }
  }

  return { created, updated, skipped, purged: purgedCount };
}
