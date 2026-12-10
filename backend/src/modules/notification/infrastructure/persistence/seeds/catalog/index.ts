import type { CatalogEntry } from "./types";
import { AUTH_TEMPLATES } from "./auth.catalog";
import { SECURITY_TEMPLATES } from "./security.catalog";
import { ALERT_TEMPLATES } from "./alert.catalog";
import { UPTIME_TEMPLATES } from "./uptime.catalog";
import { REPORT_TEMPLATES } from "./report.catalog";
import { BILLING_TEMPLATES } from "./billing.catalog";

/**
 * Full notification-template catalog, aggregated from the per-feature-module
 * category files in display order (auth → security → alert → uptime → report → billing).
 */
export const TEMPLATE_CATALOG: CatalogEntry[] = [
  ...AUTH_TEMPLATES,
  ...SECURITY_TEMPLATES,
  ...ALERT_TEMPLATES,
  ...UPTIME_TEMPLATES,
  ...REPORT_TEMPLATES,
  ...BILLING_TEMPLATES,
];

export type { CatalogEntry, TemplateCategory } from "./types";
