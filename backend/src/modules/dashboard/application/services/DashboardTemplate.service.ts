import { Injectable } from "@nestjs/common";
import {
  DashboardTemplate,
  TemplateCategory,
  allTemplates,
  templatesByCategory,
  mandatoryTemplates,
  getTemplateById as findTemplateById,
  searchTemplates as findTemplates,
} from "../templates";

/**
 * Category info for UI display
 */
export interface TemplateCategoryInfo {
  id: TemplateCategory;
  name: string;
  description: string;
  count: number;
  icon?: string;
}

/**
 * Dashboard Template Service
 * Manages pre-built dashboard templates
 */
@Injectable()
export class DashboardTemplateService {
  /**
   * Get all available templates
   */
  getTemplates(): DashboardTemplate[] {
    return allTemplates;
  }

  /**
   * Get mandatory templates (OTEL, Monitoring, Kubernetes)
   * These should be pre-installed for all organizations
   */
  getMandatoryTemplates(): DashboardTemplate[] {
    return mandatoryTemplates;
  }

  /**
   * Get templates by category
   */
  getTemplatesByCategory(category: TemplateCategory): DashboardTemplate[] {
    return templatesByCategory[category] || [];
  }

  /**
   * Get template by ID
   */
  getTemplateById(id: string): DashboardTemplate | undefined {
    return findTemplateById(id);
  }

  /**
   * Search templates by query
   */
  searchTemplates(query: string): DashboardTemplate[] {
    return findTemplates(query);
  }

  /**
   * Get all categories with info
   */
  getCategories(): TemplateCategoryInfo[] {
    const categoryInfo: Record<
      TemplateCategory,
      { name: string; description: string; icon: string }
    > = {
      [TemplateCategory.INFRASTRUCTURE]: {
        name: "Infrastructure",
        description: "System and infrastructure monitoring",
        icon: "server",
      },
      [TemplateCategory.APPLICATION]: {
        name: "Application",
        description: "Application and service monitoring",
        icon: "code",
      },
      [TemplateCategory.KUBERNETES]: {
        name: "Kubernetes",
        description: "Kubernetes cluster and workload monitoring",
        icon: "kubernetes",
      },
      [TemplateCategory.DATABASE]: {
        name: "Database",
        description: "Database performance and health",
        icon: "database",
      },
      [TemplateCategory.MESSAGING]: {
        name: "Messaging",
        description: "Message queues and event streaming",
        icon: "message",
      },
      [TemplateCategory.NETWORK]: {
        name: "Network",
        description: "Network traffic and load balancers",
        icon: "network",
      },
      [TemplateCategory.CLOUD]: {
        name: "Cloud",
        description: "Cloud provider services",
        icon: "cloud",
      },
      [TemplateCategory.BUSINESS]: {
        name: "Business",
        description: "SLOs, alerts, and business metrics",
        icon: "chart",
      },
      [TemplateCategory.CUSTOM]: {
        name: "Custom",
        description: "Custom and blank templates",
        icon: "edit",
      },
    };

    return Object.values(TemplateCategory).map((category) => ({
      id: category,
      name: categoryInfo[category].name,
      description: categoryInfo[category].description,
      icon: categoryInfo[category].icon,
      count: (templatesByCategory[category] || []).length,
    }));
  }

  /**
   * Get templates grouped by category
   */
  getTemplatesGrouped(): Record<TemplateCategory, DashboardTemplate[]> {
    return templatesByCategory;
  }

  /**
   * Get featured templates (for homepage display)
   */
  getFeaturedTemplates(): DashboardTemplate[] {
    const featuredIds = [
      "monitoring-overview",
      "otel-metrics-explorer",
      "kubernetes-cluster",
      "http-api",
      "slo",
      "postgresql",
    ];

    return featuredIds
      .map((id) => findTemplateById(id))
      .filter((t): t is DashboardTemplate => t !== undefined);
  }

  /**
   * Get OTEL specific templates
   */
  getOtelTemplates(): DashboardTemplate[] {
    return allTemplates.filter((t) => t.id.startsWith("otel-"));
  }

  /**
   * Get Monitoring specific templates
   */
  getMonitoringTemplates(): DashboardTemplate[] {
    return allTemplates.filter((t) => t.id.startsWith("monitoring-"));
  }

  /**
   * Get Kubernetes specific templates
   */
  getKubernetesTemplates(): DashboardTemplate[] {
    return templatesByCategory[TemplateCategory.KUBERNETES] || [];
  }
}

// Re-export types
export { DashboardTemplate, TemplateCategory } from "../templates";
