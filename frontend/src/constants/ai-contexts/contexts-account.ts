import type { AiContextDef } from "./types";

export const accountContexts = [
  { contextType: "account-profile", module: "account", label: "My Profile", icon: "mdi:account-circle", description: "View and edit your profile information", enabled: true },
  { contextType: "account-security", module: "account", label: "Account Security", icon: "mdi:shield-lock", description: "Manage password, MFA, and security settings", enabled: true },
  { contextType: "account-sessions", module: "account", label: "Active Sessions", icon: "mdi:devices", description: "Manage active login sessions and device access", enabled: true },
  { contextType: "account-notifications", module: "account", label: "Account Notifications", icon: "mdi:bell-cog", description: "Configure personal notification preferences", enabled: true },
  { contextType: "account-preferences", module: "account", label: "Preferences", icon: "mdi:tune-variant", description: "Customize UI theme, language, and display settings", enabled: true },
  { contextType: "account-organization", module: "account", label: "My Organization", icon: "mdi:office-building-cog", description: "View and manage your organization membership", enabled: true },
] as const satisfies readonly AiContextDef[];
