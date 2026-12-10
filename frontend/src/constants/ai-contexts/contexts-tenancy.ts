import type { AiContextDef } from "./types";

export const tenancyContexts = [
  { contextType: "tenancy", module: "tenancy", label: "Tenancy", icon: "mdi:domain", description: "Analyze multi-tenant configuration", enabled: true },
  { contextType: "tenancy-regions", module: "tenancy", label: "Regions", icon: "mdi:earth", description: "Manage deployment regions and infrastructure zones", enabled: true },
  { contextType: "tenancy-organizations", module: "tenancy", label: "Organizations", icon: "mdi:office-building", description: "Manage organizations and their subscriptions", enabled: true },
  { contextType: "tenancy-workspaces", module: "tenancy", label: "Workspaces", icon: "mdi:view-grid-plus", description: "Manage workspaces, quotas, and environments", enabled: true },
  { contextType: "tenancy-tenants", module: "tenancy", label: "Tenants", icon: "mdi:account-tie", description: "Manage tenants and ingestion configuration", enabled: true },
] as const satisfies readonly AiContextDef[];
