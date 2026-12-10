/**
 * Platform feature permission definitions.
 *
 * Covers: Alerts, Reports, Notifications, API Keys, Retention, Subscription,
 * AI Assistant, LLM, Data Masking (PII), AI Intelligence.
 */

import type { PermissionDef } from "./core-iam";

export const platformPermissions: PermissionDef[] = [
  // Alerts
  {
    name: "alert:read",
    description: "View alerts and alert rules",
    resource: "alerts",
    action: "read",
  },
  {
    name: "alert:write",
    description: "Create and update alert rules",
    resource: "alerts",
    action: "write",
  },
  {
    name: "alert:delete",
    description: "Delete alert rules",
    resource: "alerts",
    action: "delete",
  },
  {
    name: "alert:manage",
    description: "Acknowledge and resolve alerts",
    resource: "alerts",
    action: "manage",
  },

  // Reports
  {
    name: "reports:read",
    description: "View reports and schedules",
    resource: "reports",
    action: "read",
  },
  {
    name: "reports:write",
    description: "Create and update reports and schedules",
    resource: "reports",
    action: "write",
  },
  {
    name: "reports:delete",
    description: "Delete reports and schedules",
    resource: "reports",
    action: "delete",
  },

  // Notifications
  {
    name: "notifications:read",
    description: "View notification channels and history",
    resource: "notifications",
    action: "read",
  },
  {
    name: "notifications:write",
    description: "Create and update notification channels",
    resource: "notifications",
    action: "write",
  },
  {
    name: "notifications:delete",
    description: "Delete notification channels",
    resource: "notifications",
    action: "delete",
  },

  // API Keys
  {
    name: "api-keys:read",
    description: "View API keys",
    resource: "api-keys",
    action: "read",
  },
  {
    name: "api-keys:write",
    description: "Create and rotate API keys",
    resource: "api-keys",
    action: "write",
  },
  {
    name: "api-keys:delete",
    description: "Delete API keys",
    resource: "api-keys",
    action: "delete",
  },

  // Retention
  {
    name: "retention:read",
    description: "View retention policies",
    resource: "retention",
    action: "read",
  },
  {
    name: "retention:manage",
    description: "Manage retention policies",
    resource: "retention",
    action: "manage",
  },

  // Subscription
  {
    name: "subscription:read",
    description: "View subscription details",
    resource: "subscription",
    action: "read",
  },
  {
    name: "subscription:manage",
    description: "Manage subscription plans",
    resource: "subscription",
    action: "manage",
  },

  // AI Assistant
  {
    name: "ai-assistant:read",
    description: "Access AI assistant",
    resource: "ai-assistant",
    action: "read",
  },
  {
    name: "ai-assistant:manage",
    description: "Configure AI assistant settings",
    resource: "ai-assistant",
    action: "manage",
  },

  // LLM
  {
    name: "llm:read",
    description: "View LLM conversations and providers",
    resource: "llm",
    action: "read",
  },
  {
    name: "llm:chat",
    description: "Send messages to LLM chat",
    resource: "llm",
    action: "chat",
  },
  {
    name: "llm:write",
    description: "Create and update LLM providers and conversations",
    resource: "llm",
    action: "write",
  },
  {
    name: "llm:delete",
    description: "Delete LLM providers and conversations",
    resource: "llm",
    action: "delete",
  },
  {
    name: "llm:insights",
    description: "Generate AI insights and analysis",
    resource: "llm",
    action: "insights",
  },

  // Data Masking (PII)
  {
    name: "data-masking:read",
    description: "View PII masking policies and built-in patterns",
    resource: "data-masking",
    action: "read",
  },
  {
    name: "data-masking:write",
    description: "Create and update PII masking policies and test rules",
    resource: "data-masking",
    action: "write",
  },
  {
    name: "data-masking:delete",
    description: "Delete PII masking policies",
    resource: "data-masking",
    action: "delete",
  },
  {
    name: "data-masking:manage",
    description: "Enable and disable PII masking policies",
    resource: "data-masking",
    action: "manage",
  },

  // AI Intelligence
  {
    name: "ai-intelligence:read",
    description:
      "Read AI Intelligence data (anomaly events, detection rules, predictions, remediation plans, cost data)",
    resource: "ai-intelligence",
    action: "read",
  },
  {
    name: "ai-intelligence:write",
    description:
      "Create and update AI Intelligence configurations (detection rules, prediction models, budgets)",
    resource: "ai-intelligence",
    action: "write",
  },
  {
    name: "ai-intelligence:delete",
    description: "Delete AI Intelligence configurations",
    resource: "ai-intelligence",
    action: "delete",
  },
  {
    name: "ai-intelligence:manage",
    description: "Full AI Intelligence management including admin operations",
    resource: "ai-intelligence",
    action: "manage",
  },

  // AI Observability (ai-obs) — LLM/agent traces & spans read API
  {
    name: "ai-obs:read",
    description:
      "Read AI Observability data (LLM/agent traces, spans, token/cost/latency metrics)",
    resource: "ai-obs",
    action: "read",
  },
  {
    name: "ai-obs:write",
    description:
      "Create/run AI Observability evals & datasets and annotate (datasets, evaluations, LLM-as-a-Judge runs, annotation queue)",
    resource: "ai-obs",
    action: "write",
  },

  // Cardinality Observability — dynamic filter/index tiering explorer
  {
    name: "cardinality:read",
    description:
      "Read cardinality observability data (column profiles, filter usage, tier recommendations)",
    resource: "cardinality",
    action: "read",
  },
  {
    name: "cardinality:manage",
    description:
      "Manage cardinality tiering (approve/apply tier changes, budgets, agent dimension policies)",
    resource: "cardinality",
    action: "manage",
  },

  // Real User Monitoring (RUM) — browser telemetry apps & analytics
  {
    name: "rum:read",
    description:
      "Read Real User Monitoring data (apps, sessions, views, errors, resources, Core Web Vitals)",
    resource: "rum",
    action: "read",
  },
  {
    name: "rum:manage",
    description:
      "Manage RUM apps (create/update/delete apps, rotate public keys, origin allowlists, sampling)",
    resource: "rum",
    action: "manage",
  },
];
