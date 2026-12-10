/**
 * Alert Rules Registry
 * Central registry for alert rule templates (TFO-Uptime scope: Uptime monitors,
 * SSL/TLS certificates and Status Pages).
 */

import type {
  AlertRuleTemplate,
  AlertRuleCategory,
  CategoryMetadata,
  AlertSeverity,
  CategoryDisplayConfig,
} from "./types";
import { RuleCategory, CategoryDisplayConfigs } from "./types";
import {
  UptimeCategory,
  UptimeRules,
  SSLTLSCategory,
  SSLTLSRules,
} from "./categories/uptime";
import { StatusPageCategory, StatusPageRules } from "./categories/status-page";

const AllCategories: AlertRuleCategory[] = [
  UptimeCategory,
  SSLTLSCategory,
  StatusPageCategory,
];

const AllRulesByCategory: Record<RuleCategory, AlertRuleTemplate[]> = {
  [RuleCategory.UPTIME]: UptimeRules,
  [RuleCategory.SSL_TLS]: SSLTLSRules,
  [RuleCategory.STATUS_PAGE]: StatusPageRules,
};

/** Get rules by category */
export function getRulesByCategory(category: RuleCategory): AlertRuleTemplate[] {
  return AllRulesByCategory[category] || [];
}

/** Get all rules across all categories */
export function getAllRules(): AlertRuleTemplate[] {
  return [...UptimeRules, ...SSLTLSRules, ...StatusPageRules];
}

/** Get a rule by ID */
export function getRuleById(id: string): AlertRuleTemplate | undefined {
  return getAllRules().find((rule) => rule.id === id);
}

/** Get all category metadata */
export function getAllCategories(): CategoryMetadata[] {
  return AllCategories.map((c) => c.metadata);
}

/** Get category display config */
export function getCategoryDisplay(
  category: RuleCategory,
): CategoryDisplayConfig | undefined {
  return CategoryDisplayConfigs.find((c) => c.id === category);
}

/** Search rules by name or description */
export function searchRules(query: string): AlertRuleTemplate[] {
  const loweredQuery = query.toLowerCase();
  return getAllRules().filter(
    (rule) =>
      rule.name.toLowerCase().includes(loweredQuery) ||
      rule.description.toLowerCase().includes(loweredQuery),
  );
}

/** Get rules by severity */
export function getRulesBySeverity(severity: AlertSeverity): AlertRuleTemplate[] {
  return getAllRules().filter((rule) => rule.severity === severity);
}

/** Get rule count per category */
export function getRuleCountByCategory(): Partial<Record<RuleCategory, number>> {
  const counts: Partial<Record<RuleCategory, number>> = {};
  (Object.keys(AllRulesByCategory) as RuleCategory[]).forEach((cat) => {
    counts[cat] = AllRulesByCategory[cat].length;
  });
  return counts;
}

/** Get total rule count */
export function getTotalRuleCount(): number {
  return getAllRules().length;
}

/** Get categories grouped by product area */
export function getCategoriesGrouped(): Record<string, CategoryMetadata[]> {
  const all = getAllCategories();
  return {
    "Uptime Monitors": all.filter((c) =>
      [RuleCategory.UPTIME, RuleCategory.SSL_TLS].includes(c.id),
    ),
    "Status Pages": all.filter((c) => c.id === RuleCategory.STATUS_PAGE),
  };
}
