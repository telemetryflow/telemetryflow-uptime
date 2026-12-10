/**
 * Alert Rules Library (TFO-Uptime scope)
 * Pre-configured alert rule templates for Uptime monitors, SSL/TLS certificates
 * and Status Pages. Mirrors the backend rules-library.
 */

// Types & Interfaces
export * from "./types";
export { AlertSourceType, QueryLanguage } from "./types";

// Categories
export { UptimeRules, UptimeCategory, SSLTLSRules, SSLTLSCategory } from "./categories/uptime";
export { StatusPageRules, StatusPageCategory } from "./categories/status-page";

// Registry
export {
  getRulesByCategory,
  getAllRules,
  getRuleById,
  getAllCategories,
  getCategoryDisplay,
  searchRules,
  getRulesBySeverity,
  getRuleCountByCategory,
  getTotalRuleCount,
  getCategoriesGrouped,
} from "./registry";
