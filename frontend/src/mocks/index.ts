/**
 * Mock Data Module Index
 * Centralized exports for all mock data generators
 */

// Shared utilities and constants
export * from "./shared";

// Feature-specific mock data (Uptime scope: alerts, IAM/tenancy, API stats)
// Correlations - prefix exports to avoid conflicts

// Home - prefix exports to avoid conflicts

// Alerts
export {
  generateDemoAlerts,
  generateDemoAlertRules,
  generateRandomAlert,
  generateRandomAlerts,
  getAlertRuleTemplates,
  alertsMock,
} from "./alerts";
export type { MockAlert, MockAlertRule } from "./alerts";

// API Stats (mock data for /stats endpoints — centralized, unit-aligned)
export { mockAlertStats, apiStatsMock } from "./api-stats";

// Kubernetes

// IAM & Tenancy Mock Data (5-Tier RBAC)
export {
  // Users
  MOCK_USERS,
  MOCK_USER_CREDENTIALS,
  MOCK_USER_ROLES,
  MOCK_USER_ORGANIZATIONS,
  MOCK_USER_TENANTS,
  // Roles & Permissions
  MOCK_ROLES,
  MOCK_PERMISSIONS,
  // Multi-Tenancy
  MOCK_REGIONS,
  MOCK_ORGANIZATIONS,
  MOCK_WORKSPACES,
  MOCK_TENANTS,
  // Audit
  MOCK_AUDIT_LOGS,
  generateAuditLogs,
  // Helper functions
  getUserProfile,
  authenticateUser,
  generateMockTokens,
  getRoleById,
  getRoleByName,
  getPermissionsForRole,
  getOrganizationsByRegion,
  getWorkspacesByOrganization,
  getTenantsByWorkspace,
  // Unified service
  iamMock,
} from "./iam";
export type { AuditLogEntry } from "./iam";

// Reports Mock Data

// PII Data Masking Mock Data

// Static Data Generator (1000 pre-generated entries with console logging)

// Correlated Data Registry (ensures K8s, logs, traces share same pod names)
