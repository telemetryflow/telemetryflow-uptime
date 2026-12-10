/**
 * Core IAM permission definitions.
 *
 * Covers: Users, Roles, Permissions, Groups, Audit, Platform management,
 * and the IAM controller grouped-write aliases (users:write, roles:write,
 * groups:write, permissions:write, audit:read).
 */

export interface PermissionDef {
  name: string;
  description: string;
  resource: string;
  action: string;
}

export const coreIamPermissions: PermissionDef[] = [
  // Users
  {
    name: "users:create",
    description: "Create users",
    resource: "users",
    action: "create",
  },
  {
    name: "users:read",
    description: "Read users",
    resource: "users",
    action: "read",
  },
  {
    name: "users:update",
    description: "Update users",
    resource: "users",
    action: "update",
  },
  {
    name: "users:delete",
    description: "Delete users",
    resource: "users",
    action: "delete",
  },

  // Roles
  {
    name: "roles:create",
    description: "Create roles",
    resource: "roles",
    action: "create",
  },
  {
    name: "roles:read",
    description: "Read roles",
    resource: "roles",
    action: "read",
  },
  {
    name: "roles:update",
    description: "Update roles",
    resource: "roles",
    action: "update",
  },
  {
    name: "roles:delete",
    description: "Delete roles",
    resource: "roles",
    action: "delete",
  },

  // Permissions
  {
    name: "permissions:read",
    description: "Read permissions",
    resource: "permissions",
    action: "read",
  },
  {
    name: "permissions:assign",
    description: "Assign permissions",
    resource: "permissions",
    action: "assign",
  },

  // Groups
  {
    name: "groups:create",
    description: "Create groups",
    resource: "groups",
    action: "create",
  },
  {
    name: "groups:read",
    description: "Read groups",
    resource: "groups",
    action: "read",
  },
  {
    name: "groups:update",
    description: "Update groups",
    resource: "groups",
    action: "update",
  },
  {
    name: "groups:delete",
    description: "Delete groups",
    resource: "groups",
    action: "delete",
  },

  // Platform management
  {
    name: "platform:manage",
    description: "Manage platform settings",
    resource: "platform",
    action: "manage",
  },
  {
    name: "platform:audit",
    description: "View audit logs",
    resource: "platform",
    action: "audit",
  },

  // ── IAM controller aliases (grouped write permissions) ──
  // Menu group: IAM > Users, Roles, Groups, Permissions, Audit Logs
  {
    name: "users:write",
    description: "Create and update users",
    resource: "users",
    action: "write",
  },
  {
    name: "roles:write",
    description: "Create and update roles",
    resource: "roles",
    action: "write",
  },
  {
    name: "groups:write",
    description: "Create and update groups",
    resource: "groups",
    action: "write",
  },
  {
    name: "permissions:write",
    description: "Create and update permissions",
    resource: "permissions",
    action: "write",
  },
  {
    name: "audit:read",
    description: "View audit logs",
    resource: "audit",
    action: "read",
  },
];
