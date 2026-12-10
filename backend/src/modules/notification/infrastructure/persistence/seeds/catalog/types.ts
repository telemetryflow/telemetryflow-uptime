/**
 * Notification template catalog — shared types.
 *
 * The catalog is split by feature-module category (auth, security, alert,
 * uptime, report, billing); each category file exports a `CatalogEntry[]` and
 * the aggregator (`./index.ts`) concatenates them in display order.
 */

export type TemplateCategory =
  | "auth"
  | "security"
  | "alert"
  | "uptime"
  | "report"
  | "billing";

export interface CatalogEntry {
  /** Stable key == `<key>.hbs` filename (what EmailService loads). */
  key: string;
  name: string;
  category: TemplateCategory;
  /** Delivery channel (email/slack/webhook). All transactional emails = email. */
  channel: "email" | "slack" | "webhook";
  subject: string;
  /** Mirrors the real `.hbs` data tokens. */
  variables: string[];
  enabled: boolean;
  isDefault: boolean;
  timesSent: number;
  /** Hours before the deterministic base date; null = never sent. */
  lastSentHoursAgo: number | null;
}
