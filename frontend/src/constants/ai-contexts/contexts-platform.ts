import type { AiContextDef } from "./types";

export const platformContexts = [
  { contextType: "dashboard", module: "platform", label: "Dashboard", icon: "mdi:view-dashboard", description: "Analyze dashboard data", enabled: true },
  { contextType: "reports", module: "platform", label: "Reports", icon: "mdi:file-chart", description: "Analyze reports and scheduled deliveries", enabled: true },
  { contextType: "audit", module: "platform", label: "Audit", icon: "mdi:clipboard-check", description: "Analyze audit logs and compliance", enabled: true },
  { contextType: "retention", module: "platform", label: "Retention", icon: "mdi:archive-clock", description: "Analyze data retention policies", enabled: true },
  { contextType: "subscription", module: "platform", label: "Subscription", icon: "mdi:credit-card", description: "Analyze subscription and billing", enabled: true },
  { contextType: "api-keys", module: "platform", label: "API Keys", icon: "mdi:key-variant", description: "Analyze API key usage and security", enabled: true },
  { contextType: "notifications", module: "platform", label: "Notifications", icon: "mdi:bell-ring", description: "Analyze notification channels and delivery", enabled: true },
  // navIcon differs from the icon→i-mdi-* derivation (kept from the legacy getContextIcon map).
  { contextType: "data-masking", module: "platform", label: "PII Data Masking", icon: "mdi:eye-off", navIcon: "i-mdi-shield-eye", description: "Manage PII masking rules and compliance policies", enabled: true, aliases: "pii data masking privacy compliance" },
  { contextType: "system-setup", module: "platform", label: "System Setup", icon: "mdi:cog-transfer", description: "Platform configuration and initial setup", enabled: true },
  { contextType: "system-channels", module: "platform", label: "Notification Channels", icon: "mdi:bullhorn", description: "Configure and manage notification delivery channels", enabled: true },
  { contextType: "ai-assistant", module: "platform", label: "AI Assistant", icon: "mdi:robot-excited", description: "Configure LLM providers and AI assistant settings", enabled: true },
] as const satisfies readonly AiContextDef[];
