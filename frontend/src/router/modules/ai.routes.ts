import type { RouteRecordRaw } from "vue-router";

// AI capability domain — every AI route lives under /ai/.
// View files stay under src/views/ai-intelligence/ and src/views/settings/llm/;
// route URLs are intentionally decoupled from file location.
export const aiRoutes: RouteRecordRaw[] = [
  {
    path: "ai/ai-agents",
    name: "AIAssistant",
    component: () => import("@/views/settings/llm/index.vue"),
    meta: { title: "AI Assistant", icon: "carbon:machine-learning-model" },
  },
  {
    path: "ai/ai-watchdog/predictive",
    name: "PredictiveMaintenance",
    component: () => import("@/views/ai-intelligence/predictive-maintenance/index.vue"),
    meta: {
      title: "Predictive Maintenance",
      icon: "i-carbon-forecast-hail",
      requiredPermissions: ["ai-intelligence:read"],
    },
  },
  {
    path: "ai/ai-watchdog/predictive/models",
    name: "PredictionModels",
    component: () => import("@/views/ai-intelligence/predictive-maintenance/models.vue"),
    meta: {
      title: "Prediction Models",
      icon: "i-carbon-model",
      requiredPermissions: ["ai-intelligence:read"],
    },
  },
  {
    path: "ai/ai-watchdog/anomaly-detection",
    name: "AnomalyDetection",
    component: () => import("@/views/ai-intelligence/anomaly-detection/index.vue"),
    meta: {
      title: "Anomaly Detection",
      icon: "i-carbon-anomaly-detection",
      requiredPermissions: ["ai-intelligence:read"],
    },
  },
  {
    path: "ai/ai-watchdog/anomaly-detection/rules",
    name: "DetectionRules",
    component: () => import("@/views/ai-intelligence/anomaly-detection/rules.vue"),
    meta: {
      title: "Detection Rules",
      icon: "i-carbon-rule",
      requiredPermissions: ["ai-intelligence:read"],
    },
  },
  {
    path: "ai/ai-watchdog/corrective",
    name: "CorrectiveMaintenance",
    component: () => import("@/views/ai-intelligence/corrective-maintenance/index.vue"),
    meta: {
      title: "Corrective Maintenance",
      icon: "i-carbon-tools",
      requiredPermissions: ["ai-intelligence:read"],
    },
  },
  {
    path: "operations/cloud-cost",
    name: "CostOptimization",
    component: () => import("@/views/ai-intelligence/cost-optimization/index.vue"),
    meta: {
      title: "Cost Optimization",
      icon: "i-carbon-piggy-bank",
      requiredPermissions: ["ai-intelligence:read"],
    },
  },
  {
    path: "operations/cloud-cost/accounts",
    name: "CostOptimizationAccounts",
    component: () => import("@/views/ai-intelligence/cost-optimization/accounts.vue"),
    meta: {
      title: "Cloud Accounts",
      icon: "i-carbon-cloud",
      requiredPermissions: ["ai-intelligence:read"],
    },
  },
  {
    path: "operations/cloud-cost/budgets",
    name: "CostOptimizationBudgets",
    component: () => import("@/views/ai-intelligence/cost-optimization/budgets.vue"),
    meta: {
      title: "Cost Budgets",
      icon: "i-carbon-chart-bar",
      requiredPermissions: ["ai-intelligence:read"],
    },
  },
  {
    path: "operations/cloud-cost/recommendations",
    name: "CostOptimizationRecommendations",
    component: () => import("@/views/ai-intelligence/cost-optimization/recommendations.vue"),
    meta: {
      title: "Cost Recommendations",
      icon: "i-carbon-recommend",
      requiredPermissions: ["ai-intelligence:read"],
    },
  },
];
