// Base types and helpers
export * from "./base.template";

// Template collections by category
export * from "./infrastructure.templates";
export * from "./kubernetes.templates";
export * from "./database.templates";
export * from "./messaging.templates";
export * from "./network.templates";
export * from "./cloud.templates";
export * from "./application.templates";
export * from "./business.templates";
export * from "./custom.templates";
export * from "./otel.templates";
export * from "./monitoring.templates";

// Import all template collections
import { infrastructureTemplates } from "./infrastructure.templates";
import { kubernetesTemplates } from "./kubernetes.templates";
import { databaseTemplates } from "./database.templates";
import { messagingTemplates } from "./messaging.templates";
import { networkTemplates } from "./network.templates";
import { cloudTemplates } from "./cloud.templates";
import { applicationTemplates } from "./application.templates";
import { businessTemplates } from "./business.templates";
import { customTemplates } from "./custom.templates";
import { otelTemplates } from "./otel.templates";
import { monitoringTemplates } from "./monitoring.templates";
import { DashboardTemplate, TemplateCategory } from "./base.template";

/**
 * Mandatory templates (OTEL + Monitoring + Kubernetes)
 * These should be pre-installed for all organizations
 */
export const mandatoryTemplates: DashboardTemplate[] = [
  ...otelTemplates,
  ...monitoringTemplates,
  ...kubernetesTemplates.filter((t) => t.tags.includes("mandatory")),
];

/**
 * All dashboard templates grouped by category
 */
export const allTemplates: DashboardTemplate[] = [
  ...otelTemplates,
  ...monitoringTemplates,
  ...infrastructureTemplates,
  ...kubernetesTemplates,
  ...databaseTemplates,
  ...messagingTemplates,
  ...networkTemplates,
  ...cloudTemplates,
  ...applicationTemplates,
  ...businessTemplates,
  ...customTemplates,
];

/**
 * Templates grouped by category for easy access
 */
export const templatesByCategory: Record<
  TemplateCategory,
  DashboardTemplate[]
> = {
  [TemplateCategory.INFRASTRUCTURE]: [
    ...monitoringTemplates,
    ...infrastructureTemplates,
  ],
  [TemplateCategory.KUBERNETES]: kubernetesTemplates,
  [TemplateCategory.DATABASE]: databaseTemplates,
  [TemplateCategory.MESSAGING]: messagingTemplates,
  [TemplateCategory.NETWORK]: networkTemplates,
  [TemplateCategory.CLOUD]: cloudTemplates,
  [TemplateCategory.APPLICATION]: [...otelTemplates, ...applicationTemplates],
  [TemplateCategory.BUSINESS]: businessTemplates,
  [TemplateCategory.CUSTOM]: customTemplates,
};

/**
 * Get template by ID
 */
export function getTemplateById(id: string): DashboardTemplate | undefined {
  return allTemplates.find((t) => t.id === id);
}

/**
 * Get templates by category
 */
export function getTemplatesByCategory(
  category: TemplateCategory,
): DashboardTemplate[] {
  return templatesByCategory[category] || [];
}

/**
 * Search templates by query
 */
export function searchTemplates(query: string): DashboardTemplate[] {
  const lower = query.toLowerCase();
  return allTemplates.filter(
    (t) =>
      t.name.toLowerCase().includes(lower) ||
      t.description.toLowerCase().includes(lower) ||
      t.tags.some((tag) => tag.toLowerCase().includes(lower)),
  );
}
