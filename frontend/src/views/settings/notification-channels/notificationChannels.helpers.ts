import type { SelectOption } from "naive-ui";
import type { NotificationChannel, NotificationChannelType } from "@/types";

export interface UsageItem {
  name: string;
  source: "rule" | "monitor";
  severity?: string;
  monitorType?: string;
  monitorStatus?: string;
}

export const statusBadgeColors: Record<string, { bg: string; color: string }> = {
  enabled: { bg: "#22c55e", color: "#ffffff" },
  disabled: { bg: "#6b7280", color: "#ffffff" },
};

export const severityBadgeColors: Record<string, { bg: string; color: string }> = {
  critical: { bg: "#ef4444", color: "#ffffff" },
  warning: { bg: "#f59e0b", color: "#ffffff" },
  info: { bg: "#3b82f6", color: "#ffffff" },
};

export const usageBadgeColors: Record<string, { bg: string; color: string }> = {
  critical: { bg: "#ef4444", color: "#ffffff" },
  warning: { bg: "#f59e0b", color: "#ffffff" },
  info: { bg: "#3b82f6", color: "#ffffff" },
  monitor: { bg: "rgba(14, 165, 233, 0.15)", color: "#0ea5e9" },
};

export const typeOptions: (SelectOption & { icon?: string })[] = [
  { label: "All Types", value: "all", icon: "carbon:filter" },
  { label: "Email", value: "email", icon: "carbon:email" },
  { label: "Slack", value: "slack", icon: "carbon:logo-slack" },
  { label: "Discord", value: "discord", icon: "carbon:logo-discord" },
  { label: "MS Teams", value: "msteams", icon: "mdi:microsoft-teams" },
  { label: "Zoom", value: "zoom", icon: "mdi:video" },
  { label: "Telegram", value: "telegram", icon: "mdi:telegram" },
  { label: "PagerDuty", value: "pagerduty", icon: "simple-icons:pagerduty" },
  { label: "OpsGenie", value: "opsgenie", icon: "simple-icons:opsgenie" },
  { label: "ServiceNow", value: "servicenow", icon: "simple-icons:now" },
  { label: "JIRA", value: "jira", icon: "simple-icons:jira" },
  { label: "Webhook", value: "webhook", icon: "carbon:webhook" },
];

export const statusOptions: SelectOption[] = [
  { label: "All Status", value: "all" },
  { label: "Enabled", value: "enabled" },
  { label: "Disabled", value: "disabled" },
];

export function getChannelColor(type: NotificationChannelType): { color: string; bg: string } {
  const colors: Record<NotificationChannelType, { color: string; bg: string }> = {
    email: { color: "#3b82f6", bg: "rgba(59, 130, 246, 0.1)" },
    slack: { color: "#e01e5a", bg: "rgba(224, 30, 90, 0.1)" },
    discord: { color: "#5865f2", bg: "rgba(88, 101, 242, 0.1)" },
    msteams: { color: "#6264a7", bg: "rgba(98, 100, 167, 0.1)" },
    zoom: { color: "#2d8cff", bg: "rgba(45, 140, 255, 0.1)" },
    telegram: { color: "#26a5e4", bg: "rgba(38, 165, 228, 0.1)" },
    webhook: { color: "#f59e0b", bg: "rgba(245, 158, 11, 0.1)" },
    pagerduty: { color: "#06ac38", bg: "rgba(6, 172, 56, 0.1)" },
    opsgenie: { color: "#2684ff", bg: "rgba(38, 132, 255, 0.1)" },
    servicenow: { color: "#62d84e", bg: "rgba(98, 216, 78, 0.1)" },
    jira: { color: "#0052cc", bg: "rgba(0, 82, 204, 0.1)" },
  };
  return colors[type] || { color: "#6b7280", bg: "rgba(107, 114, 128, 0.1)" };
}

export function getChannelConfigSummary(channel: NotificationChannel): string {
  switch (channel.type) {
    case "email": {
      const count = channel.config.recipients?.length ?? 0;
      const host = channel.config.smtpHost;
      return count > 0
        ? `${count} recipient(s)${host ? ` via ${host}` : ""}`
        : host ? `SMTP: ${host}` : "Email";
    }
    case "slack":
      return channel.config.channel || (channel.config.webhookUrl ? channel.config.webhookUrl.substring(0, 40) + "..." : "Slack Webhook");
    case "discord":
      return channel.config.username || "Discord Webhook";
    case "msteams":
      return channel.config.title || "MS Teams Webhook";
    case "zoom":
      return channel.config.botJid || "Zoom Webhook";
    case "telegram":
      return channel.config.chatId ? `Chat: ${channel.config.chatId}` : "Telegram";
    case "webhook":
      return channel.config.url ? channel.config.url.substring(0, 40) + "..." : "Webhook";
    case "pagerduty":
      return `Severity: ${channel.config.severity || "error"}`;
    case "opsgenie":
      return `Priority: ${channel.config.priority || "P3"}`;
    case "servicenow":
      return channel.config.instanceUrl
        ? `ITSM: ${String(channel.config.instanceUrl).replace(/^https?:\/\//, "").replace(/\/+$/, "")}`
        : "ServiceNow";
    case "jira":
      return channel.config.projectKey
        ? `${String(channel.config.projectKey).toUpperCase()} @ ${String(channel.config.baseUrl || "").replace(/^https?:\/\//, "").replace(/\/+$/, "")}`
        : "JIRA ITSM";
    default:
      return "";
  }
}
