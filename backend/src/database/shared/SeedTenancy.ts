/**
 * TELEMETRYFLOW Platform — Seed Tenancy Constants (SINGLE SOURCE OF TRUTH)
 *
 * Region / Organization / Tenant / Workspace definitions shared by every
 * seed (Regions, Organizations, Workspaces, Tenants, DefaultUsers, LLM).
 * This file is TelemetryFlow-specific — each whitelabel keeps its own
 * copy with its own topology. Never mix brands here.
 *
 * ── Topology ────────────────────────────────────────────────────────────────
 * Region ap-southeast-3 : TELEMETRIDATA — tenant TELEMETRYFLOW,
 *                         workspace TELEMETRYFLOW-Workspace
 * Region ap-southeast-3 : DEMO — tenant DEMO-Tenant, workspace DEMO-Workspace
 *
 * ── Users (email: {username}.{platform}@telemetryflow.id) ──────────────────
 *   usernames: superadmin | administrator | developer | viewer | demo
 *   platform: telemetryflow (single platform)
 *   + 1 hidden Super Human (super.human@telemetryflow.id) — multi-region, no filter
 *
 * ── Access model ────────────────────────────────────────────────────────────
 *   Super Human       → no region filter (multi-region), hidden from data rows
 *   Super Admin       → region-scoped (full access within region)
 *   Administrator     → organization-scoped (full CRUD within org)
 *   Developer         → organization-scoped (CRU, no delete)
 *   Viewer            → organization-scoped (read-only)
 *   Demo              → organization-scoped, read-only
 */

// ── Regions ─────────────────────────────────────────────────────────────────

export interface SeedRegion {
  code: string;
  name: string;
  description: string;
}

export const SEED_REGIONS: SeedRegion[] = [
  {
    code: "ap-southeast-3",
    name: "Asia Pacific (Jakarta)",
    description: "Indonesia region - TelemetryFlow platform & DEMO organization",
  },
];

/** Main region (hosts the primary organization) */
export const PRIMARY_REGION_CODE = "ap-southeast-3";

// ── Organizations / Tenants / Workspaces ────────────────────────────────────

export interface SeedTenantDef {
  code: string;
  name: string;
  description: string;
  domain: string;
  /** Workspace code this tenant belongs to */
  workspaceCode: string;
}

export interface SeedWorkspaceDef {
  code: string;
  name: string;
  description: string;
}

export interface SeedOrganizationDef {
  code: string;
  name: string;
  description: string;
  domain: string;
  regionCode: string;
  /** Platform label used in user emails ({username}.{emailLabel}@telemetryflow.id) */
  emailLabel: string;
  /** Primary platform org (Super Admin / Super Human live here) */
  isPrimary?: boolean;
  /** Demo-scoped org (read-only Demo users bind here) */
  isDemo?: boolean;
  workspaces: SeedWorkspaceDef[];
  tenants: SeedTenantDef[];
}

export const SEED_ORGANIZATIONS: SeedOrganizationDef[] = [
  {
    code: "TELEMETRIDATA",
    name: "Telemetri Data Indonesia",
    description: "TelemetryFlow organization - Default organization",
    domain: "telemetryflow.id",
    regionCode: PRIMARY_REGION_CODE,
    emailLabel: "telemetryflow",
    isPrimary: true,
    workspaces: [
      {
        code: "TELEMETRYFLOW-Workspace",
        name: "TelemetryFlow Workspace",
        description: "Default workspace for TelemetryFlow platform",
      },
    ],
    tenants: [
      {
        code: "TELEMETRYFLOW",
        name: "TelemetryFlow",
        description: "TelemetryFlow platform tenant",
        domain: "telemetryflow.id",
        workspaceCode: "TELEMETRYFLOW-Workspace",
      },
    ],
  },
  {
    code: "DEMO",
    name: "Demo",
    description: "Demo organization - read-only demonstrations",
    domain: "demo.telemetryflow.id",
    regionCode: PRIMARY_REGION_CODE,
    emailLabel: "demo",
    isDemo: true,
    workspaces: [
      { code: "DEMO-Workspace", name: "Demo Workspace", description: "Demo organization workspace" },
    ],
    tenants: [
      {
        code: "DEMO-Tenant",
        name: "Demo Tenant",
        description: "Demo organization tenant",
        domain: "demo.telemetryflow.id",
        workspaceCode: "DEMO-Workspace",
      },
    ],
  },
];

export function primaryOrg(): SeedOrganizationDef {
  return SEED_ORGANIZATIONS.find((o) => o.isPrimary) ?? SEED_ORGANIZATIONS[0];
}

export function demoOrg(): SeedOrganizationDef {
  return SEED_ORGANIZATIONS.find((o) => o.isDemo) ?? primaryOrg();
}

/** First tenant code of an org (user binding) */
export function firstTenantCode(org: SeedOrganizationDef): string {
  return org.tenants[0].code;
}

// ── Roles ───────────────────────────────────────────────────────────────────

export const SEED_ROLE_NAMES = {
  superHuman: "Super Human",
  superAdmin: "Super Administrator",
  administrator: "Administrator",
  developer: "Developer",
  viewer: "Viewer",
  demo: "Demo",
} as const;

// ── Brand identity ──────────────────────────────────────────────────────────

export interface BrandIdentity {
  /** Primary platform domain for user emails */
  domain: string;
  /** Region-bound Super Administrator email */
  superAdminEmail: string;
  /** Unrestricted, hidden Super Human email */
  superHumanEmail: string;
}

export const BRAND_IDENTITY: BrandIdentity = {
  domain: "telemetryflow.id",
  superAdminEmail: "superadmin.telemetryflow@telemetryflow.id",
  superHumanEmail: "super.human@telemetryflow.id",
};
