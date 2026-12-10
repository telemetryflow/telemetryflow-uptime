import type { AiContextDef } from "./types";

export const platformContexts = [
  { contextType: "audit", module: "platform", label: "Audit", icon: "mdi:clipboard-check", description: "Analyze audit logs and compliance", enabled: true },
  { contextType: "notifications", module: "platform", label: "Notifications", icon: "mdi:bell-ring", description: "Analyze notification channels and delivery", enabled: true },
  // navIcon differs from the icon→i-mdi-* derivation (kept from the legacy getContextIcon map).
  { contextType: "system-setup", module: "platform", label: "System Setup", icon: "mdi:cog-transfer", description: "Platform configuration and initial setup", enabled: true },
  { contextType: "system-channels", module: "platform", label: "Notification Channels", icon: "mdi:bullhorn", description: "Configure and manage notification delivery channels", enabled: true },
  { contextType: "ai-assistant", module: "platform", label: "AI Assistant", icon: "mdi:robot-excited", description: "Configure LLM providers and AI assistant settings", enabled: true },
] as const satisfies readonly AiContextDef[];
