/**
 * Tenancy permission definitions.
 *
 * Covers: Organizations, Workspaces, Tenants, Regions (plural resources),
 * and the Tenancy controller singular aliases (region, organization,
 * workspace, tenant).
 */

import type { PermissionDef } from "./core-iam";

export const tenancyPermissions: PermissionDef[] = [
  // Organizations
  {
    name: "organizations:create",
    description: "Create organizations",
    resource: "organizations",
    action: "create",
  },
  {
    name: "organizations:read",
    description: "Read organizations",
    resource: "organizations",
    action: "read",
  },
  {
    name: "organizations:update",
    description: "Update organizations",
    resource: "organizations",
    action: "update",
  },
  {
    name: "organizations:delete",
    description: "Delete organizations",
    resource: "organizations",
    action: "delete",
  },

  // Workspaces
  {
    name: "workspaces:create",
    description: "Create workspaces",
    resource: "workspaces",
    action: "create",
  },
  {
    name: "workspaces:read",
    description: "Read workspaces",
    resource: "workspaces",
    action: "read",
  },
  {
    name: "workspaces:update",
    description: "Update workspaces",
    resource: "workspaces",
    action: "update",
  },
  {
    name: "workspaces:delete",
    description: "Delete workspaces",
    resource: "workspaces",
    action: "delete",
  },

  // Tenants
  {
    name: "tenants:create",
    description: "Create tenants",
    resource: "tenants",
    action: "create",
  },
  {
    name: "tenants:read",
    description: "Read tenants",
    resource: "tenants",
    action: "read",
  },
  {
    name: "tenants:update",
    description: "Update tenants",
    resource: "tenants",
    action: "update",
  },
  {
    name: "tenants:delete",
    description: "Delete tenants",
    resource: "tenants",
    action: "delete",
  },

  // Regions
  {
    name: "regions:create",
    description: "Create regions",
    resource: "regions",
    action: "create",
  },
  {
    name: "regions:read",
    description: "Read regions",
    resource: "regions",
    action: "read",
  },
  {
    name: "regions:update",
    description: "Update regions",
    resource: "regions",
    action: "update",
  },
  {
    name: "regions:delete",
    description: "Delete regions",
    resource: "regions",
    action: "delete",
  },

  // ── Tenancy controller aliases (singular grouped write permissions) ──
  // Menu group: Tenancy > Regions, Organizations, Workspaces, Tenants
  {
    name: "region:read",
    description: "View regions",
    resource: "region",
    action: "read",
  },
  {
    name: "region:write",
    description: "Create and update regions",
    resource: "region",
    action: "write",
  },
  {
    name: "region:delete",
    description: "Delete regions",
    resource: "region",
    action: "delete",
  },
  {
    name: "organization:read",
    description: "View organizations",
    resource: "organization",
    action: "read",
  },
  {
    name: "organization:write",
    description: "Create and update organizations",
    resource: "organization",
    action: "write",
  },
  {
    name: "organization:delete",
    description: "Delete organizations",
    resource: "organization",
    action: "delete",
  },
  {
    name: "workspace:read",
    description: "View workspaces",
    resource: "workspace",
    action: "read",
  },
  {
    name: "workspace:write",
    description: "Create and update workspaces",
    resource: "workspace",
    action: "write",
  },
  {
    name: "workspace:delete",
    description: "Delete workspaces",
    resource: "workspace",
    action: "delete",
  },
  {
    name: "tenant:read",
    description: "View tenants",
    resource: "tenant",
    action: "read",
  },
  {
    name: "tenant:write",
    description: "Create and update tenants",
    resource: "tenant",
    action: "write",
  },
  {
    name: "tenant:delete",
    description: "Delete tenants",
    resource: "tenant",
    action: "delete",
  },
];
