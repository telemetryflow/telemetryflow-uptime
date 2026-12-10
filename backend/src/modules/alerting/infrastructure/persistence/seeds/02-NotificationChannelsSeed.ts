import { DataSource } from "typeorm";
import { BaseSeed } from "@/database/shared/BaseSeed";
import { v4 as uuidv4 } from "uuid";

interface ChannelDef {
  name: string;
  description: string;
  type: string;
  enabled: boolean;
  sendResolved: boolean;
  sendReminder: boolean;
  reminderInterval?: string;
  orgCodes: string[];
  config: string;
}

/**
 * Alerting Seed 2 — Notification Channels (TelemetryFlow generic demo)
 *
 * Seeds a small set of GENERIC demo notification channels (email / Slack /
 * webhook / PagerDuty) to every organization so the alerting UI has example
 * channels to show. They are intentionally EMPTY of credentials — every
 * endpoint/secret comes from an environment variable with an EMPTY fallback, so
 * a fresh checkout ships NO secrets and the channels are inert until an operator
 * configures them (via env or the UI).
 *
 * SECURITY: never hardcode a real webhook URL, token, SMTP password, or API key
 * here — those belong in env/secret storage only. (This file previously carried
 * real third-party production credentials; they were removed and must be
 * rotated at the provider.)
 *
 * Config JSONB keys use camelCase (NotificationChannelConfig); DB columns are
 * snake_case, mapped at upsert time.
 */
export class NotificationChannelsSeed extends BaseSeed {
  name = "NotificationChannelsSeed";
  moduleName = "alerting";
  order = 2;
  dependencies = ["OrganizationsSeed"];

  async run(dataSource: DataSource): Promise<void> {
    this.log("Seeding notification channels...");

    const tableCheck = await dataSource.query(`
      SELECT EXISTS (
        SELECT FROM "information_schema"."tables"
        WHERE "table_schema" = 'public' AND "table_name" = 'notification_channels'
      )
    `);

    if (!tableCheck[0].exists) {
      this.logError("notification_channels table does not exist. Run migrations first.");
      return;
    }

    // Load all organizations — every channel is seeded to every org. Derive the
    // target org list from the ACTUAL organizations table (not a hardcoded
    // SeedTenancy list) so any org — current or future — gets the full channel
    // set when the seed runs.
    const allOrgs = (await dataSource.query(
      `SELECT organization_id, code FROM organizations WHERE deleted_at IS NULL`,
    )) as Array<{ organization_id: string; code: string }>;
    const orgMap: Record<string, string> = {};
    for (const org of allOrgs) {
      orgMap[org.code] = org.organization_id;
    }

    // Every organization (incl. DEMO) gets all channels.
    const ALL_ORGS = allOrgs.map((o) => o.code);
    const env = (k: string): string => process.env[k] || "";

    const channelDefs: ChannelDef[] = [
      // ── Email (SMTP) — configure recipients + SMTP via env ────────────────────
      {
        name: "DevOps Email",
        description: "Email alerts to the DevOps team (configure via TFO_* env / UI)",
        type: "email",
        enabled: false,
        sendResolved: true,
        sendReminder: false,
        orgCodes: ALL_ORGS,
        config: JSON.stringify({
          recipients: env("TFO_ALERT_EMAIL_RECIPIENTS")
            ? env("TFO_ALERT_EMAIL_RECIPIENTS").split(",").map((s) => s.trim())
            : [],
          fromName: "TelemetryFlow Alerts",
          fromEmail: env("TFO_ALERT_FROM_EMAIL") || "no-reply@telemetryflow.id",
          smtpHost: env("TFO_SMTP_HOST"),
          smtpPort: Number(env("TFO_SMTP_PORT")) || 587,
          smtpUser: env("TFO_SMTP_USER"),
          smtpPassword: env("TFO_SMTP_PASSWORD"),
          smtpSecure: false,
        }),
      },
      // ── Slack — configure webhook via env ─────────────────────────────────────
      {
        name: "Slack Alerts",
        description: "Slack Webhook to the alerts channel (configure webhook via env / UI)",
        type: "slack",
        enabled: false,
        sendResolved: true,
        sendReminder: false,
        orgCodes: ALL_ORGS,
        config: JSON.stringify({
          webhookUrl: env("TFO_SLACK_WEBHOOK_URL"),
          channel: "alerts",
          iconEmoji: ":rotating_light:",
        }),
      },
      // ── Generic webhook — configure URL via env ───────────────────────────────
      {
        name: "Webhook",
        description: "Generic outbound webhook for alerts (configure URL via env / UI)",
        type: "webhook",
        enabled: false,
        sendResolved: true,
        sendReminder: false,
        orgCodes: ALL_ORGS,
        config: JSON.stringify({
          webhookUrl: env("TFO_ALERT_WEBHOOK_URL"),
        }),
      },
      // ── PagerDuty — configure integration key via env ─────────────────────────
      {
        name: "PagerDuty",
        description: "PagerDuty Events API v2 (configure integration key via env / UI)",
        type: "pagerduty",
        enabled: false,
        sendResolved: true,
        sendReminder: true,
        reminderInterval: "1h",
        orgCodes: ALL_ORGS,
        config: JSON.stringify({
          integrationKey: env("TFO_PAGERDUTY_INTEGRATION_KEY"),
        }),
      },
    ];

    let upserted = 0;

    for (const channel of channelDefs) {
      for (const orgCode of channel.orgCodes) {
        const organizationId = orgMap[orgCode];
        if (!organizationId) {
          this.logError(`Organization not found: ${orgCode}, skipping channel: ${channel.name}`);
          continue;
        }

        // Map camelCase TS object → snake_case DB columns
        await this.upsert(
          dataSource,
          "notification_channels",
          {
            id: uuidv4(),
            organization_id: organizationId,
            name: channel.name,
            description: channel.description,
            type: channel.type,
            config: channel.config,
            enabled: channel.enabled,
            send_resolved: channel.sendResolved,
            send_reminder: channel.sendReminder,
            ...(channel.reminderInterval ? { reminder_interval: channel.reminderInterval } : {}),
          },
          ["organization_id", "name"],
        );

        this.logSuccess(`Upserted [${orgCode}] ${channel.name}`);
        upserted++;
      }
    }

    this.log(`Notification channels seeded: ${upserted} upserted`);
  }
}
