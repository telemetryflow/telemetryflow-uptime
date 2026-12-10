import type { AiContextDef } from "./types";

export const iamContexts = [
  { contextType: "iam", module: "iam", label: "IAM", icon: "mdi:shield-account", description: "Analyze identity, access, and permissions", enabled: true },
  { contextType: "iam-users", module: "iam", label: "IAM Users", icon: "mdi:account-group", description: "Manage users, invitations, and account status", enabled: true },
  { contextType: "iam-roles", module: "iam", label: "IAM Roles", icon: "mdi:shield-key", description: "Manage roles and permission bundles", enabled: true },
  { contextType: "iam-permissions", module: "iam", label: "IAM Permissions", icon: "mdi:lock-open-check", description: "Browse and analyze permission catalog", enabled: true },
  { contextType: "iam-matrix", module: "iam", label: "IAM Matrix", icon: "mdi:table-lock", description: "View role-permission matrix and access map", enabled: true },
  { contextType: "iam-assignments", module: "iam", label: "IAM Assignments", icon: "mdi:account-arrow-right", description: "Manage role assignments for users and workspaces", enabled: true },
] as const satisfies readonly AiContextDef[];
