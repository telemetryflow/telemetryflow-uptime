/**
 * Alert Rules Registry
 * Central registry for all alert rule templates (TFO-Uptime scope:
 * Uptime monitors, SSL/TLS certificates and Status Pages).
 */

import {
  AlertRuleTemplate,
  AlertRuleCategory,
  RuleCategory,
  CategoryMetadata,
} from "./types";

import {
  UptimeCategory,
  UptimeRules,
  SSLTLSCategory,
  SSLTLSRules,
} from "./categories/uptime";
import { StatusPageCategory, StatusPageRules } from "./categories/status-page";

/**
 * All registered categories
 */
export const AlertRulesRegistry: Record<RuleCategory, AlertRuleCategory> = {
  [RuleCategory.UPTIME]: UptimeCategory,
  [RuleCategory.SSL_TLS]: SSLTLSCategory,
  [RuleCategory.STATUS_PAGE]: StatusPageCategory,
};

/**
 * Rules grouped by category
 */
export const AllRulesByCategory: Record<RuleCategory, AlertRuleTemplate[]> = {
  [RuleCategory.UPTIME]: UptimeRules,
  [RuleCategory.SSL_TLS]: SSLTLSRules,
  [RuleCategory.STATUS_PAGE]: StatusPageRules,
};

/**
 * Get rules by category
 */
export function getRulesByCategory(
  category: RuleCategory,
): AlertRuleTemplate[] {
  return AllRulesByCategory[category] || [];
}

/**
 * Get all rules across all categories
 */
export function getAllRules(): AlertRuleTemplate[] {
  return [...UptimeRules, ...SSLTLSRules, ...StatusPageRules];
}

/**
 * Get a rule by ID
 */
export function getRuleById(id: string): AlertRuleTemplate | undefined {
  return getAllRules().find((rule) => rule.id === id);
}

/**
 * Get all category metadata
 */
export function getAllCategories(): CategoryMetadata[] {
  const categories = new Map<string, CategoryMetadata>();

  Object.values(AlertRulesRegistry).forEach((cat) => {
    if (!categories.has(cat.metadata.id)) {
      categories.set(cat.metadata.id, cat.metadata);
    }
  });

  return Array.from(categories.values());
}

/**
 * Search rules by name or description
 */
export function searchRules(query: string): AlertRuleTemplate[] {
  const loweredQuery = query.toLowerCase();
  return getAllRules().filter(
    (rule) =>
      rule.name.toLowerCase().includes(loweredQuery) ||
      rule.description.toLowerCase().includes(loweredQuery),
  );
}

/**
 * Get rules by severity
 */
export function getRulesBySeverity(
  severity: "critical" | "warning" | "info",
): AlertRuleTemplate[] {
  return getAllRules().filter((rule) => rule.severity === severity);
}

/**
 * Get rule count per category
 */
export function getRuleCountByCategory(): Record<RuleCategory, number> {
  const counts = {} as Record<RuleCategory, number>;

  Object.entries(AllRulesByCategory).forEach(([category, rules]) => {
    counts[category as RuleCategory] = rules.length;
  });

  return counts;
}

/**
 * Get total rule count
 */
export function getTotalRuleCount(): number {
  return getAllRules().length;
}
