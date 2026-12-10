/**
 * AI Intelligence API client
 * Frontend API client for Anomaly Detection + Corrective Maintenance modules
 */

import { iamClient } from "./iam";
import { config } from "@/config";
import type {
  RemediationPlan,
  RemediationStats,
  ListRemediationPlansResponse,
  GenerateRemediationPlanRequest,
  ListRemediationPlansQuery,
} from "@/types/ai-intelligence";
import type {
  DetectionRule,
  AnomalyEvent,
  AnomalyStats,
  AnomalyTimelinePoint,
  ListDetectionRulesResponse,
  ListAnomalyEventsResponse,
  CreateDetectionRuleRequest,
  UpdateDetectionRuleRequest,
  ListDetectionRulesQuery,
  ListAnomalyEventsQuery,
  LLMAnomalyAnalysis,
  CloudAccount,
  CostBudget,
  CostRecommendation,
  CostDataPoint,
  BudgetStatusResponse,
  CreateCloudAccountRequest,
  UpdateCloudAccountRequest,
  CreateCostBudgetRequest,
  UpdateCostBudgetRequest,
  ListCloudAccountsResponse,
  ListCostBudgetsResponse,
  ListCostRecommendationsResponse,
  CostAnalysisQuery,
  PredictionModel,
  Prediction,
  HealthScore,
  PredictionTimelinePoint,
  ListPredictionModelsResponse,
  ListPredictionsResponse,
  CreatePredictionModelRequest,
  UpdatePredictionModelRequest,
  ListPredictionModelsQuery,
  ListPredictionsQuery,
} from "@/types/ai-intelligence";

// ==================== ENDPOINTS ====================

export const ANOMALY_DETECTION_ENDPOINTS = {
  // Detection Rules
  RULES: "/detection-rules",
  RULE: (id: string) => `/detection-rules/${id}`,
  RULE_TOGGLE: (id: string) => `/detection-rules/${id}/toggle`,
  RULE_RECOMPUTE: (id: string) => `/detection-rules/${id}/recompute-baseline`,
  // Anomaly Events
  EVENTS: "/anomaly-events",
  EVENT: (id: string) => `/anomaly-events/${id}`,
  EVENT_ANALYZE: (id: string) => `/anomaly-events/${id}/analyze`,
  EVENTS_TIMELINE: "/anomaly-events/timeline",
  EVENTS_STATS: "/anomaly-events/stats",
} as const;

// ==================== MOCK DATA ====================

const now = Date.now();
const hour = 3600000;

function mockRules(): DetectionRule[] {
  return [
    {
      id: "dr-001",
      organizationId: "org-001",
      name: "CPU Usage Spike",
      metricName: "system.cpu.utilization",
      signalType: "metric",
      detectionMethod: "z-score",
      baselineConfig: {
        lookbackWeeks: 4,
        temporalSegmentation: true,
        warningSigma: 3,
        criticalSigma: 5,
        minDataPoints: 30,
        stddevFloor: 0.001,
      },
      state: "active",
      baselineStatus: "ready",
      enabled: true,
      createAlertOnAnomaly: true,
      lastEvaluatedAt: new Date(now - hour).toISOString(),
      lastAnomalyAt: new Date(now - 2 * hour).toISOString(),
      lastAnomalyScore: 0.87,
      createdAt: new Date(now - 30 * 24 * hour).toISOString(),
      updatedAt: new Date(now - hour).toISOString(),
    },
    {
      id: "dr-002",
      organizationId: "org-001",
      name: "Memory Pressure",
      metricName: "system.memory.utilization",
      signalType: "metric",
      detectionMethod: "z-score",
      baselineConfig: {
        lookbackWeeks: 4,
        temporalSegmentation: true,
        warningSigma: 3,
        criticalSigma: 5,
        minDataPoints: 30,
        stddevFloor: 0.001,
      },
      state: "active",
      baselineStatus: "ready",
      enabled: true,
      createAlertOnAnomaly: true,
      lastEvaluatedAt: new Date(now - hour).toISOString(),
      createdAt: new Date(now - 30 * 24 * hour).toISOString(),
      updatedAt: new Date(now - hour).toISOString(),
    },
    {
      id: "dr-003",
      organizationId: "org-001",
      name: "HTTP Latency Spike",
      metricName: "http.server.duration",
      signalType: "metric",
      detectionMethod: "z-score",
      baselineConfig: {
        lookbackWeeks: 4,
        temporalSegmentation: true,
        warningSigma: 2,
        criticalSigma: 4,
        minDataPoints: 30,
        stddevFloor: 0.001,
      },
      state: "active",
      baselineStatus: "ready",
      enabled: true,
      createAlertOnAnomaly: true,
      lastEvaluatedAt: new Date(now - hour).toISOString(),
      lastAnomalyAt: new Date(now - 5 * hour).toISOString(),
      lastAnomalyScore: 0.73,
      createdAt: new Date(now - 25 * 24 * hour).toISOString(),
      updatedAt: new Date(now - 2 * hour).toISOString(),
    },
    {
      id: "dr-004",
      organizationId: "org-001",
      name: "Log Error Volume",
      metricName: "log.error.count",
      signalType: "log",
      detectionMethod: "z-score",
      baselineConfig: {
        lookbackWeeks: 4,
        temporalSegmentation: true,
        warningSigma: 2.5,
        criticalSigma: 4.5,
        minDataPoints: 30,
        stddevFloor: 0.001,
      },
      state: "active",
      baselineStatus: "ready",
      enabled: true,
      createAlertOnAnomaly: true,
      lastEvaluatedAt: new Date(now - hour).toISOString(),
      createdAt: new Date(now - 20 * 24 * hour).toISOString(),
      updatedAt: new Date(now - hour).toISOString(),
    },
    {
      id: "dr-005",
      organizationId: "org-001",
      name: "Pod Restart Anomaly",
      metricName: "k8s.pod.restarts",
      signalType: "metric",
      detectionMethod: "iqr",
      baselineConfig: {
        lookbackWeeks: 4,
        temporalSegmentation: true,
        warningSigma: 2,
        criticalSigma: 3.5,
        minDataPoints: 30,
        stddevFloor: 0.001,
      },
      state: "initializing",
      baselineStatus: "pending",
      enabled: true,
      createAlertOnAnomaly: true,
      createdAt: new Date(now - 2 * 24 * hour).toISOString(),
      updatedAt: new Date(now - 24 * hour).toISOString(),
    },
  ];
}

function mockEvents(): AnomalyEvent[] {
  return [
    {
      id: "ev-001",
      organizationId: "org-001",
      detectionRuleId: "dr-001",
      metricName: "system.cpu.utilization",
      signalType: "metric",
      observedValue: 0.94,
      expectedValue: 0.42,
      anomalyScore: 0.87,
      zScore: 5.2,
      sigmaLevel: 5.2,
      severity: "critical",
      detectionMethod: "z-score",
      labels: { host: "node-01" },
      resourceAttributes: {},
      correlatedSignals: ["ev-002"],
      timestamp: new Date(now - 2 * hour).toISOString(),
    },
    {
      id: "ev-002",
      organizationId: "org-001",
      detectionRuleId: "dr-003",
      metricName: "http.server.duration",
      signalType: "metric",
      observedValue: 1250,
      expectedValue: 180,
      anomalyScore: 0.73,
      zScore: 3.8,
      sigmaLevel: 3.8,
      severity: "warning",
      detectionMethod: "z-score",
      labels: { service: "api-gateway" },
      resourceAttributes: {},
      correlatedSignals: ["ev-001"],
      timestamp: new Date(now - 5 * hour).toISOString(),
    },
    {
      id: "ev-003",
      organizationId: "org-001",
      detectionRuleId: "dr-001",
      metricName: "system.cpu.utilization",
      signalType: "metric",
      observedValue: 0.88,
      expectedValue: 0.41,
      anomalyScore: 0.79,
      zScore: 4.6,
      sigmaLevel: 4.6,
      severity: "critical",
      detectionMethod: "z-score",
      labels: { host: "node-02" },
      resourceAttributes: {},
      correlatedSignals: [],
      timestamp: new Date(now - 8 * hour).toISOString(),
    },
  ];
}

function mockStats(): AnomalyStats {
  return {
    total: 47,
    critical: 12,
    warning: 35,
    last24h: 8,
    avgAnomalyScore: 0.71,
    topMetrics: [
      { metricName: "system.cpu.utilization", count: 18 },
      { metricName: "http.server.duration", count: 14 },
      { metricName: "system.memory.utilization", count: 9 },
      { metricName: "log.error.count", count: 6 },
    ],
  };
}

function mockTimeline(): AnomalyTimelinePoint[] {
  const points: AnomalyTimelinePoint[] = [];
  for (let i = 23; i >= 0; i--) {
    points.push({
      bucket: new Date(now - i * hour).toISOString(),
      total: Math.floor(Math.random() * 5),
      critical: Math.floor(Math.random() * 2),
      warning: Math.floor(Math.random() * 3),
      avgScore: Math.round((0.5 + Math.random() * 0.4) * 1000) / 1000,
    });
  }
  return points;
}

// ==================== API METHODS ====================

export const anomalyDetectionApi = {
  // ── Detection Rules ──────────────────────────────────────────────────────

  async listRules(
    params?: ListDetectionRulesQuery,
  ): Promise<ListDetectionRulesResponse> {
    if (config.useMock) {
      const rules = mockRules();
      return {
        data: rules,
        total: rules.length,
        page: params?.page ?? 1,
        pageSize: params?.pageSize ?? 20,
      };
    }
    return iamClient.get<ListDetectionRulesResponse>(
      ANOMALY_DETECTION_ENDPOINTS.RULES,
      { params },
    );
  },

  async getRule(id: string): Promise<DetectionRule> {
    if (config.useMock) {
      const rule = mockRules().find((r) => r.id === id);
      if (!rule) throw new Error("Rule not found");
      return rule;
    }
    return iamClient.get<DetectionRule>(ANOMALY_DETECTION_ENDPOINTS.RULE(id));
  },

  async createRule(
    payload: CreateDetectionRuleRequest,
  ): Promise<DetectionRule> {
    if (config.useMock) {
      return {
        id: `dr-${Date.now()}`,
        organizationId: "org-001",
        name: payload.name,
        metricName: payload.metricName,
        signalType: payload.signalType ?? "metric",
        detectionMethod: payload.detectionMethod ?? "z-score",
        baselineConfig: {
          lookbackWeeks: payload.lookbackWeeks ?? 4,
          temporalSegmentation: payload.temporalSegmentation ?? true,
          warningSigma: payload.warningSigma ?? 3,
          criticalSigma: payload.criticalSigma ?? 5,
          minDataPoints: payload.minDataPoints ?? 30,
          stddevFloor: payload.stddevFloor ?? 0.001,
        },
        state: "initializing",
        baselineStatus: "pending",
        enabled: true,
        createAlertOnAnomaly: payload.createAlertOnAnomaly ?? true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }
    return iamClient.post<DetectionRule>(
      ANOMALY_DETECTION_ENDPOINTS.RULES,
      payload,
    );
  },

  async updateRule(
    id: string,
    payload: UpdateDetectionRuleRequest,
  ): Promise<DetectionRule> {
    if (config.useMock) {
      const rule = mockRules().find((r) => r.id === id) ?? mockRules()[0];
      return { ...rule, ...payload, updatedAt: new Date().toISOString() };
    }
    return iamClient.patch<DetectionRule>(
      ANOMALY_DETECTION_ENDPOINTS.RULE(id),
      payload,
    );
  },

  async deleteRule(id: string): Promise<void> {
    if (config.useMock) return;
    await iamClient.delete(ANOMALY_DETECTION_ENDPOINTS.RULE(id));
  },

  async toggleRule(id: string, enabled: boolean): Promise<DetectionRule> {
    if (config.useMock) {
      const rule = mockRules().find((r) => r.id === id) ?? mockRules()[0];
      return { ...rule, updatedAt: new Date().toISOString() };
    }
    return iamClient.post<DetectionRule>(
      ANOMALY_DETECTION_ENDPOINTS.RULE_TOGGLE(id),
      { enabled },
    );
  },

  async recomputeBaseline(id: string): Promise<{ ok: boolean }> {
    if (config.useMock) return { ok: true };
    return iamClient.post<{ ok: boolean }>(
      ANOMALY_DETECTION_ENDPOINTS.RULE_RECOMPUTE(id),
    );
  },

  // ── Anomaly Events ────────────────────────────────────────────────────────

  async listEvents(
    params?: ListAnomalyEventsQuery,
  ): Promise<ListAnomalyEventsResponse> {
    if (config.useMock) {
      const events = mockEvents();
      return {
        data: events,
        total: events.length,
        page: params?.page ?? 1,
        pageSize: params?.pageSize ?? 20,
      };
    }
    return iamClient.get<ListAnomalyEventsResponse>(
      ANOMALY_DETECTION_ENDPOINTS.EVENTS,
      { params },
    );
  },

  async getEvent(id: string): Promise<AnomalyEvent> {
    if (config.useMock) {
      const event = mockEvents().find((e) => e.id === id);
      if (!event) throw new Error("Event not found");
      return event;
    }
    return iamClient.get<AnomalyEvent>(ANOMALY_DETECTION_ENDPOINTS.EVENT(id));
  },

  async analyzeEvent(
    id: string,
  ): Promise<{ ok: boolean; analysis?: LLMAnomalyAnalysis }> {
    if (config.useMock) {
      return {
        ok: true,
        analysis: {
          summary:
            "High CPU utilization detected on node-01, correlated with increased HTTP latency on api-gateway.",
          rootCauses: [
            "Potential memory leak causing GC pressure",
            "Increased request volume from downstream service",
          ],
          impact:
            "API response times degraded by ~6x. Risk of SLA breach if sustained.",
          recommendations: [
            "Scale out api-gateway pods horizontally",
            "Investigate GC logs for memory pressure patterns",
            "Review recent deployments for CPU-intensive changes",
          ],
          confidence: 0.82,
          analysisTimestamp: new Date().toISOString(),
        },
      };
    }
    return iamClient.post<{ ok: boolean; analysis?: LLMAnomalyAnalysis }>(
      ANOMALY_DETECTION_ENDPOINTS.EVENT_ANALYZE(id),
    );
  },

  async getTimeline(
    from?: string,
    to?: string,
    interval?: string,
  ): Promise<AnomalyTimelinePoint[]> {
    if (config.useMock) return mockTimeline();
    return iamClient.get<AnomalyTimelinePoint[]>(
      ANOMALY_DETECTION_ENDPOINTS.EVENTS_TIMELINE,
      { params: { from, to, interval } },
    );
  },

  async getStats(): Promise<AnomalyStats> {
    if (config.useMock) return mockStats();
    return iamClient.get<AnomalyStats>(ANOMALY_DETECTION_ENDPOINTS.EVENTS_STATS);
  },
};

// ==================== CORRECTIVE MAINTENANCE ====================

export const CORRECTIVE_MAINTENANCE_ENDPOINTS = {
  PLANS: "/remediation-plans",
  PLAN: (id: string) => `/remediation-plans/${id}`,
  STATS: "/remediation-plans/stats",
  GENERATE: "/remediation-plans/generate",
  APPROVE: (id: string) => `/remediation-plans/${id}/approve`,
  REJECT: (id: string) => `/remediation-plans/${id}/reject`,
  EXECUTE: (id: string) => `/remediation-plans/${id}/execute`,
  COMPLETE: (id: string) => `/remediation-plans/${id}/complete`,
  FAIL: (id: string) => `/remediation-plans/${id}/fail`,
  ACTION: (planId: string, actionId: string) => `/remediation-plans/${planId}/actions/${actionId}`,
} as const;

function mockPlans(): RemediationPlan[] {
  const now = Date.now();
  const h = 3600000;
  return [
    {
      id: "crm-001",
      organizationId: "org-001",
      triggerType: "anomaly",
      triggerContext: { metricName: "system.cpu.utilization", severity: "critical", anomalyScore: 0.91 },
      title: "Investigate CPU Spike on node-01",
      description: "CPU utilization exceeded 5-sigma threshold on node-01.",
      rootCauseHypothesis: "Possible memory leak causing GC pressure or runaway process consuming CPU cycles.",
      riskLevel: "high",
      status: "proposed",
      llmModel: "claude-sonnet-4-6",
      llmLatencyMs: 1240,
      notifyOnCreate: true,
      actions: [
        { id: "act-001", planId: "crm-001", sequenceOrder: 1, actionType: "investigate", title: "Check process CPU usage", description: "Run top or review process metrics.", status: "pending" },
        { id: "act-002", planId: "crm-001", sequenceOrder: 2, actionType: "manual", title: "Escalate to on-call", description: "Page the on-call engineer if CPU stays high.", status: "pending" },
      ],
      createdAt: new Date(now - 2 * h).toISOString(),
      updatedAt: new Date(now - 2 * h).toISOString(),
    },
    {
      id: "crm-002",
      organizationId: "org-001",
      triggerType: "anomaly",
      triggerContext: { metricName: "http.server.duration", severity: "critical", anomalyScore: 0.78 },
      title: "Investigate HTTP Latency Spike on api-gateway",
      description: "HTTP p99 latency increased 6x above baseline.",
      rootCauseHypothesis: "Upstream dependency slowdown or connection pool exhaustion.",
      riskLevel: "high",
      status: "approved",
      approvedAt: new Date(now - 30 * 60 * 1000).toISOString(),
      llmModel: "claude-sonnet-4-6",
      llmLatencyMs: 980,
      notifyOnCreate: true,
      actions: [],
      createdAt: new Date(now - 3 * h).toISOString(),
      updatedAt: new Date(now - h).toISOString(),
    },
    {
      id: "crm-003",
      organizationId: "org-001",
      triggerType: "manual",
      title: "Investigate Log Error Volume Anomaly",
      description: "Log error volume increased 3x in the last hour.",
      rootCauseHypothesis: "NullPointerException pattern in payment service.",
      riskLevel: "medium",
      status: "completed",
      completedAt: new Date(now - h).toISOString(),
      llmModel: "claude-sonnet-4-6",
      llmLatencyMs: 1100,
      notifyOnCreate: true,
      actions: [],
      createdAt: new Date(now - 5 * h).toISOString(),
      updatedAt: new Date(now - h).toISOString(),
    },
    {
      id: "crm-004",
      organizationId: "org-001",
      triggerType: "prediction",
      title: "Proactive Memory Investigation for node-02",
      description: "Memory utilization predicted to breach 90% within 2 hours.",
      rootCauseHypothesis: "Memory leak suspected in caching layer.",
      riskLevel: "medium",
      status: "rejected",
      rejectedAt: new Date(now - 2 * h).toISOString(),
      llmModel: "claude-sonnet-4-6",
      llmLatencyMs: 870,
      notifyOnCreate: false,
      actions: [],
      createdAt: new Date(now - 6 * h).toISOString(),
      updatedAt: new Date(now - 2 * h).toISOString(),
    },
  ];
}

function mockRemediationStats(): RemediationStats {
  return {
    total: 12,
    byStatus: { proposed: 3, approved: 2, executing: 1, completed: 5, failed: 1, rejected: 0 },
    byTriggerType: { anomaly: 7, prediction: 2, alert: 1, manual: 2 },
    successRate: 83,
    pendingApproval: 3,
  };
}

export const correctiveMaintenanceApi = {
  async listPlans(params?: ListRemediationPlansQuery): Promise<ListRemediationPlansResponse> {
    if (config.useMock) {
      const plans = mockPlans();
      return { data: plans, total: plans.length, page: params?.page ?? 1, pageSize: params?.pageSize ?? 20 };
    }
    return iamClient.get<ListRemediationPlansResponse>(CORRECTIVE_MAINTENANCE_ENDPOINTS.PLANS, { params });
  },

  async getPlan(id: string): Promise<RemediationPlan> {
    if (config.useMock) {
      const plan = mockPlans().find((p) => p.id === id);
      if (!plan) throw new Error("Plan not found");
      return plan;
    }
    return iamClient.get<RemediationPlan>(CORRECTIVE_MAINTENANCE_ENDPOINTS.PLAN(id));
  },

  async getStats(): Promise<RemediationStats> {
    if (config.useMock) return mockRemediationStats();
    return iamClient.get<RemediationStats>(CORRECTIVE_MAINTENANCE_ENDPOINTS.STATS);
  },

  async generate(payload: GenerateRemediationPlanRequest): Promise<RemediationPlan> {
    if (config.useMock) {
      return { ...mockPlans()[0], id: `crm-${Date.now()}`, triggerType: payload.triggerType as any };
    }
    return iamClient.post<RemediationPlan>(CORRECTIVE_MAINTENANCE_ENDPOINTS.GENERATE, payload);
  },

  async approve(id: string): Promise<RemediationPlan> {
    if (config.useMock) {
      const plan = mockPlans().find((p) => p.id === id) ?? mockPlans()[0];
      return { ...plan, status: "approved", approvedAt: new Date().toISOString() };
    }
    return iamClient.post<RemediationPlan>(CORRECTIVE_MAINTENANCE_ENDPOINTS.APPROVE(id));
  },

  async reject(id: string, comment?: string): Promise<RemediationPlan> {
    if (config.useMock) {
      const plan = mockPlans().find((p) => p.id === id) ?? mockPlans()[0];
      return { ...plan, status: "rejected", rejectedAt: new Date().toISOString() };
    }
    return iamClient.post<RemediationPlan>(CORRECTIVE_MAINTENANCE_ENDPOINTS.REJECT(id), { comment });
  },

  async execute(id: string): Promise<RemediationPlan> {
    if (config.useMock) {
      const plan = mockPlans().find((p) => p.id === id) ?? mockPlans()[1];
      return { ...plan, status: "executing" };
    }
    return iamClient.post<RemediationPlan>(CORRECTIVE_MAINTENANCE_ENDPOINTS.EXECUTE(id));
  },

  async complete(id: string): Promise<RemediationPlan> {
    if (config.useMock) {
      const plan = mockPlans().find((p) => p.id === id) ?? mockPlans()[1];
      return { ...plan, status: "completed", completedAt: new Date().toISOString() };
    }
    return iamClient.post<RemediationPlan>(CORRECTIVE_MAINTENANCE_ENDPOINTS.COMPLETE(id));
  },

  async fail(id: string, reason: string): Promise<RemediationPlan> {
    if (config.useMock) {
      const plan = mockPlans().find((p) => p.id === id) ?? mockPlans()[1];
      return { ...plan, status: "failed", failedAt: new Date().toISOString(), failureReason: reason };
    }
    return iamClient.post<RemediationPlan>(CORRECTIVE_MAINTENANCE_ENDPOINTS.FAIL(id), { reason });
  },

  async updateActionStatus(
    planId: string,
    actionId: string,
    status: string,
    failureReason?: string,
  ): Promise<{ ok: boolean }> {
    if (config.useMock) return { ok: true };
    return iamClient.patch<{ ok: boolean }>(
      CORRECTIVE_MAINTENANCE_ENDPOINTS.ACTION(planId, actionId),
      { status, failureReason },
    );
  },
};

// ==================== COST OPTIMIZATION ====================

const COST_ENDPOINTS = {
  // Cloud accounts
  ACCOUNTS: "/cloud-accounts",
  ACCOUNT: (id: string) => `/cloud-accounts/${id}`,
  ACCOUNT_TEST: (id: string) => `/cloud-accounts/${id}/test-connection`,
  ACCOUNT_SYNC: (id: string) => `/cloud-accounts/${id}/sync`,
  // Cost analysis
  BREAKDOWN: "/cost-analysis/breakdown",
  TREND: "/cost-analysis/trend",
  BY_PROVIDER: "/cost-analysis/by-provider",
  TOP_SERVICES: "/cost-analysis/top-services",
  // Budgets
  BUDGETS: "/cost-budgets",
  BUDGET: (id: string) => `/cost-budgets/${id}`,
  BUDGET_STATUS: (id: string) => `/cost-budgets/${id}/status`,
  // Recommendations
  RECOMMENDATIONS: "/cost-recommendations",
  RECOMMENDATION: (id: string) => `/cost-recommendations/${id}`,
  RECOMMENDATIONS_GENERATE: "/cost-recommendations/generate",
  RECOMMENDATION_STATUS: (id: string) => `/cost-recommendations/${id}/status`,
};

// ── Mock data ──────────────────────────────────────────────────────────────────

const mockAccounts = (): CloudAccount[] => [
  {
    id: "acc-aws-001",
    organizationId: "org-001",
    name: "AWS Production",
    provider: "aws",
    accountIdentifier: "123456789012",
    syncConfig: {},
    status: "active",
    consecutiveSyncFailures: 0,
    isEnabled: true,
    mtdSpend: 4200,
    spendTrend: [120, 132, 128, 145, 150, 148, 162, 158],
    trendDirection: "up",
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-04-01T00:00:00Z",
  },
  {
    id: "acc-gcp-001",
    organizationId: "org-001",
    name: "GCP Main Project",
    provider: "gcp",
    accountIdentifier: "my-project-id",
    syncConfig: {},
    status: "active",
    consecutiveSyncFailures: 0,
    isEnabled: true,
    mtdSpend: 1100,
    spendTrend: [58, 55, 60, 52, 49, 47, 44, 42],
    trendDirection: "down",
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-04-01T00:00:00Z",
  },
  {
    id: "acc-do-001",
    organizationId: "org-001",
    name: "DigitalOcean",
    provider: "digitalocean",
    syncConfig: {},
    status: "error",
    consecutiveSyncFailures: 3,
    isEnabled: true,
    mtdSpend: 320,
    spendTrend: [11, 11, 10, 11, 10, 11, 10, 11],
    trendDirection: "flat",
    createdAt: "2026-02-01T00:00:00Z",
    updatedAt: "2026-04-01T00:00:00Z",
  },
];

const mockBudgets = (): CostBudget[] => [
  {
    id: "budget-001",
    organizationId: "org-001",
    name: "Monthly AWS Budget",
    amount: 5000,
    currency: "USD",
    period: "monthly",
    scope: { providers: ["aws"] },
    thresholds: [
      { level: "warning", percentage: 80 },
      { level: "critical", percentage: 100 },
    ],
    status: "warning",
    currentSpend: 4200,
    lastEvaluatedAt: "2026-04-20T06:00:00Z",
    isEnabled: true,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-04-20T06:00:00Z",
  },
  {
    id: "budget-002",
    organizationId: "org-001",
    name: "Quarterly Total Cloud",
    amount: 20000,
    currency: "USD",
    period: "quarterly",
    scope: {},
    thresholds: [
      { level: "warning", percentage: 75 },
      { level: "critical", percentage: 95 },
    ],
    status: "ok",
    currentSpend: 11800,
    lastEvaluatedAt: "2026-04-20T06:00:00Z",
    isEnabled: true,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-04-20T06:00:00Z",
  },
];

const mockRecommendations = (): CostRecommendation[] => [
  {
    id: "rec-001",
    organizationId: "org-001",
    category: "rightsizing",
    title: "Downsize over-provisioned EC2 instances",
    description: "Several EC2 instances show CPU utilization below 10%. Downsizing saves ~50%.",
    estimatedMonthlySavings: 420,
    confidenceScore: 0.87,
    provider: "aws",
    resourceLabel: "i-0abc1234 / m5.xlarge",
    currentMonthlyCost: 840,
    optimizedMonthlyCost: 420,
    effort: "low",
    affectedResources: [{ resourceId: "i-0abc1234", instanceType: "m5.xlarge" }],
    status: "open",
    createdAt: "2026-04-18T10:00:00Z",
    updatedAt: "2026-04-18T10:00:00Z",
  },
  {
    id: "rec-002",
    organizationId: "org-001",
    category: "commitment",
    title: "Purchase Reserved Instances for baseline workloads",
    description: "1-year reserved instances provide up to 40% discount over on-demand.",
    estimatedMonthlySavings: 850,
    confidenceScore: 0.92,
    provider: "aws",
    resourceLabel: "EC2 baseline fleet",
    currentMonthlyCost: 2125,
    optimizedMonthlyCost: 1275,
    effort: "medium",
    affectedResources: [],
    status: "open",
    createdAt: "2026-04-18T10:00:00Z",
    updatedAt: "2026-04-18T10:00:00Z",
  },
  {
    id: "rec-003",
    organizationId: "org-001",
    category: "waste",
    title: "Remove unattached EBS volumes",
    description: "12 EBS volumes are unattached for more than 14 days.",
    estimatedMonthlySavings: 95,
    confidenceScore: 0.95,
    provider: "aws",
    resourceLabel: "12 EBS volumes",
    currentMonthlyCost: 95,
    optimizedMonthlyCost: 0,
    effort: "low",
    affectedResources: [],
    status: "accepted",
    createdAt: "2026-04-15T09:00:00Z",
    updatedAt: "2026-04-19T14:00:00Z",
  },
  {
    id: "rec-004",
    organizationId: "org-001",
    category: "storage",
    title: "Enable GCS lifecycle rules for cold data",
    description: "Transition objects older than 90 days to Nearline storage (65% cost reduction).",
    estimatedMonthlySavings: 180,
    confidenceScore: 0.83,
    provider: "gcp",
    resourceLabel: "production-backups (2.4 TB)",
    currentMonthlyCost: 277,
    optimizedMonthlyCost: 97,
    effort: "medium",
    affectedResources: [{ bucket: "production-backups", sizeGb: 2400 }],
    status: "open",
    createdAt: "2026-04-18T10:00:00Z",
    updatedAt: "2026-04-18T10:00:00Z",
  },
  {
    id: "rec-005",
    organizationId: "org-001",
    category: "scheduling",
    title: "Shut down non-production resources overnight",
    description: "Auto-shutdown schedule reduces runtime by ~65% for dev/staging environments.",
    estimatedMonthlySavings: 310,
    confidenceScore: 0.88,
    resourceLabel: "dev/staging environments",
    currentMonthlyCost: 477,
    optimizedMonthlyCost: 167,
    effort: "high",
    affectedResources: [],
    status: "open",
    createdAt: "2026-04-18T10:00:00Z",
    updatedAt: "2026-04-18T10:00:00Z",
  },
];

const mockBreakdown = (): CostDataPoint[] => [
  { date: "2026-04-01", provider: "aws", serviceName: "EC2", serviceCategory: "compute", region: "us-east-1", pricingModel: "on-demand", totalCostUsd: 1820, totalUsage: 720 },
  { date: "2026-04-01", provider: "aws", serviceName: "RDS", serviceCategory: "database", region: "us-east-1", pricingModel: "on-demand", totalCostUsd: 680, totalUsage: 720 },
  { date: "2026-04-01", provider: "aws", serviceName: "S3", serviceCategory: "storage", region: "us-east-1", pricingModel: "on-demand", totalCostUsd: 240, totalUsage: 5000 },
  { date: "2026-04-01", provider: "gcp", serviceName: "Compute Engine", serviceCategory: "compute", region: "us-central1", pricingModel: "on-demand", totalCostUsd: 560, totalUsage: 480 },
  { date: "2026-04-01", provider: "digitalocean", serviceName: "DigitalOcean Services", serviceCategory: "compute", region: "global", pricingModel: "on-demand", totalCostUsd: 320, totalUsage: 1 },
];

// ── API client ────────────────────────────────────────────────────────────────

export const costOptimizationApi = {
  // Cloud Accounts
  async listAccounts(params?: { page?: number; pageSize?: number; provider?: string; status?: string }): Promise<ListCloudAccountsResponse> {
    if (config.useMock) {
      const items = mockAccounts();
      return { data: items, total: items.length, page: 1, pageSize: 20 };
    }
    return iamClient.get<ListCloudAccountsResponse>(COST_ENDPOINTS.ACCOUNTS, { params });
  },

  async getAccount(id: string): Promise<CloudAccount> {
    if (config.useMock) return mockAccounts().find((a) => a.id === id) ?? mockAccounts()[0];
    return iamClient.get<CloudAccount>(COST_ENDPOINTS.ACCOUNT(id));
  },

  async createAccount(payload: CreateCloudAccountRequest): Promise<CloudAccount> {
    if (config.useMock) return { ...mockAccounts()[0], id: `acc-${Date.now()}`, ...payload } as CloudAccount;
    return iamClient.post<CloudAccount>(COST_ENDPOINTS.ACCOUNTS, payload);
  },

  async updateAccount(id: string, payload: UpdateCloudAccountRequest): Promise<CloudAccount> {
    if (config.useMock) return { ...mockAccounts()[0], id, ...payload } as CloudAccount;
    return iamClient.patch<CloudAccount>(COST_ENDPOINTS.ACCOUNT(id), payload);
  },

  async deleteAccount(id: string): Promise<void> {
    if (config.useMock) return;
    return iamClient.delete(COST_ENDPOINTS.ACCOUNT(id));
  },

  async testConnection(id: string): Promise<{ success: boolean; message?: string }> {
    if (config.useMock) return { success: true };
    return iamClient.post<{ success: boolean; message?: string }>(COST_ENDPOINTS.ACCOUNT_TEST(id));
  },

  async triggerSync(id: string): Promise<{ queued: boolean }> {
    if (config.useMock) return { queued: true };
    return iamClient.post<{ queued: boolean }>(COST_ENDPOINTS.ACCOUNT_SYNC(id));
  },

  // Cost Analysis
  async getBreakdown(query: CostAnalysisQuery): Promise<CostDataPoint[]> {
    if (config.useMock) return mockBreakdown();
    return iamClient.get<CostDataPoint[]>(COST_ENDPOINTS.BREAKDOWN, { params: query });
  },

  async getTrend(query: CostAnalysisQuery): Promise<CostDataPoint[]> {
    if (config.useMock) {
      return Array.from({ length: 20 }, (_, i) => ({
        date: new Date(Date.now() - (19 - i) * 86400000).toISOString().split("T")[0],
        provider: "all",
        serviceName: "all",
        serviceCategory: "all",
        region: "global",
        pricingModel: "on-demand",
        totalCostUsd: 180 + Math.random() * 60,
        totalUsage: 0,
      }));
    }
    return iamClient.get<CostDataPoint[]>(COST_ENDPOINTS.TREND, { params: query });
  },

  async getCostByProvider(query: CostAnalysisQuery): Promise<{ provider: string; totalCostUsd: number }[]> {
    if (config.useMock) {
      return [
        { provider: "aws", totalCostUsd: 4200 },
        { provider: "gcp", totalCostUsd: 1100 },
        { provider: "digitalocean", totalCostUsd: 320 },
      ];
    }
    return iamClient.get<{ provider: string; totalCostUsd: number }[]>(COST_ENDPOINTS.BY_PROVIDER, { params: query });
  },

  async getTopServices(query: CostAnalysisQuery & { limit?: number }): Promise<{ serviceName: string; provider: string; totalCostUsd: number }[]> {
    if (config.useMock) {
      return [
        { serviceName: "EC2", provider: "aws", totalCostUsd: 1820 },
        { serviceName: "RDS", provider: "aws", totalCostUsd: 680 },
        { serviceName: "Compute Engine", provider: "gcp", totalCostUsd: 560 },
        { serviceName: "S3", provider: "aws", totalCostUsd: 240 },
        { serviceName: "DigitalOcean Services", provider: "digitalocean", totalCostUsd: 320 },
      ];
    }
    return iamClient.get<{ serviceName: string; provider: string; totalCostUsd: number }[]>(COST_ENDPOINTS.TOP_SERVICES, { params: query });
  },

  // Cost Budgets
  async listBudgets(params?: { page?: number; pageSize?: number }): Promise<ListCostBudgetsResponse> {
    if (config.useMock) {
      const items = mockBudgets();
      return { data: items, total: items.length, page: 1, pageSize: 20 };
    }
    return iamClient.get<ListCostBudgetsResponse>(COST_ENDPOINTS.BUDGETS, { params });
  },

  async getBudget(id: string): Promise<CostBudget> {
    if (config.useMock) return mockBudgets().find((b) => b.id === id) ?? mockBudgets()[0];
    return iamClient.get<CostBudget>(COST_ENDPOINTS.BUDGET(id));
  },

  async createBudget(payload: CreateCostBudgetRequest): Promise<CostBudget> {
    if (config.useMock) return { ...mockBudgets()[0], id: `budget-${Date.now()}`, ...payload } as CostBudget;
    return iamClient.post<CostBudget>(COST_ENDPOINTS.BUDGETS, payload);
  },

  async updateBudget(id: string, payload: UpdateCostBudgetRequest): Promise<CostBudget> {
    if (config.useMock) return { ...mockBudgets()[0], id, ...payload } as CostBudget;
    return iamClient.patch<CostBudget>(COST_ENDPOINTS.BUDGET(id), payload);
  },

  async deleteBudget(id: string): Promise<void> {
    if (config.useMock) return;
    return iamClient.delete(COST_ENDPOINTS.BUDGET(id));
  },

  async getBudgetStatus(id: string): Promise<BudgetStatusResponse> {
    if (config.useMock) {
      const b = mockBudgets().find((x) => x.id === id) ?? mockBudgets()[0];
      return {
        budgetId: b.id,
        name: b.name,
        amount: b.amount,
        currency: b.currency,
        currentSpend: b.currentSpend,
        percentage: Math.round((b.currentSpend / b.amount) * 100),
        status: b.status,
        thresholdsTriggered: b.status !== "ok" ? [{ level: b.status, percentage: b.thresholds.find((t) => t.level === b.status)?.percentage ?? 80 }] : [],
        periodFrom: new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString(),
        periodTo: new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).toISOString(),
      };
    }
    return iamClient.get<BudgetStatusResponse>(COST_ENDPOINTS.BUDGET_STATUS(id));
  },

  // Cost Recommendations
  async listRecommendations(params?: {
    page?: number;
    pageSize?: number;
    category?: string;
    provider?: string;
    status?: string;
  }): Promise<ListCostRecommendationsResponse> {
    if (config.useMock) {
      const items = mockRecommendations();
      return { data: items, total: items.length, page: 1, pageSize: 20 };
    }
    return iamClient.get<ListCostRecommendationsResponse>(COST_ENDPOINTS.RECOMMENDATIONS, { params });
  },

  async getRecommendation(id: string): Promise<CostRecommendation> {
    if (config.useMock) return mockRecommendations().find((r) => r.id === id) ?? mockRecommendations()[0];
    return iamClient.get<CostRecommendation>(COST_ENDPOINTS.RECOMMENDATION(id));
  },

  async generateRecommendations(): Promise<CostRecommendation[]> {
    if (config.useMock) return mockRecommendations();
    return iamClient.post<CostRecommendation[]>(COST_ENDPOINTS.RECOMMENDATIONS_GENERATE);
  },

  async updateRecommendationStatus(
    id: string,
    status: "accepted" | "dismissed" | "implemented",
  ): Promise<CostRecommendation> {
    if (config.useMock) {
      const rec = mockRecommendations().find((r) => r.id === id) ?? mockRecommendations()[0];
      return { ...rec, status };
    }
    return iamClient.patch<CostRecommendation>(COST_ENDPOINTS.RECOMMENDATION_STATUS(id), { status });
  },
};

// ==================== PREDICTIVE MAINTENANCE ====================

export const PREDICTIVE_MAINTENANCE_ENDPOINTS = {
  MODELS: "/prediction-models",
  MODEL: (id: string) => `/prediction-models/${id}`,
  MODEL_TOGGLE: (id: string) => `/prediction-models/${id}/toggle`,
  MODEL_RUN: (id: string) => `/prediction-models/${id}/run`,
  PREDICTIONS: "/predictions",
  PREDICTIONS_TIMELINE: "/predictions/timeline",
  PREDICTIONS_HEALTH_SCORES: "/predictions/health-scores",
  PREDICTION_SUMMARIZE: (id: string) => `/predictions/${id}/summarize`,
} as const;

function mockPredictionModels(): PredictionModel[] {
  const now = new Date().toISOString();
  return [
    {
      id: "pm-001",
      organizationId: "org-001",
      name: "CPU Capacity Forecasting",
      description: "Predicts CPU exhaustion using linear regression",
      resourceType: "cpu",
      algorithm: "linear-regression",
      horizons: ["1h", "6h", "24h"],
      lookbackMultiplier: 2.0,
      alertThreshold: 0.9,
      holtWintersConfig: { alpha: 0.3, beta: 0.1, gamma: 0.1 },
      notificationChannelIds: [],
      isEnabled: true,
      state: "active",
      lastEvaluatedAt: now,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "pm-002",
      organizationId: "org-001",
      name: "Memory Pressure Prediction",
      description: "Predicts memory exhaustion with Holt-Winters",
      resourceType: "memory",
      algorithm: "holt-winters",
      horizons: ["1h", "6h", "24h"],
      lookbackMultiplier: 2.0,
      alertThreshold: 0.85,
      holtWintersConfig: { alpha: 0.4, beta: 0.2, gamma: 0.1 },
      notificationChannelIds: [],
      isEnabled: true,
      state: "active",
      lastEvaluatedAt: now,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "pm-003",
      organizationId: "org-001",
      name: "Disk Exhaustion Forecast",
      description: "Predicts disk space exhaustion",
      resourceType: "disk",
      algorithm: "linear-regression",
      horizons: ["6h", "24h", "7d"],
      lookbackMultiplier: 3.0,
      alertThreshold: 0.9,
      holtWintersConfig: { alpha: 0.3, beta: 0.1, gamma: 0.1 },
      notificationChannelIds: [],
      isEnabled: true,
      state: "active",
      lastEvaluatedAt: now,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "pm-004",
      organizationId: "org-001",
      name: "Network Saturation Predictor",
      description: "Forecasts network bandwidth saturation",
      resourceType: "network",
      algorithm: "linear-regression",
      horizons: ["1h", "6h"],
      lookbackMultiplier: 2.0,
      alertThreshold: 0.9,
      holtWintersConfig: { alpha: 0.3, beta: 0.1, gamma: 0.1 },
      notificationChannelIds: [],
      isEnabled: false,
      state: "initializing",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "pm-005",
      organizationId: "org-001",
      name: "K8s Node Pressure",
      description: "Predicts Kubernetes node resource pressure",
      resourceType: "node",
      algorithm: "holt-winters",
      horizons: ["1h", "6h", "24h"],
      lookbackMultiplier: 2.0,
      alertThreshold: 0.85,
      holtWintersConfig: { alpha: 0.35, beta: 0.15, gamma: 0.1 },
      notificationChannelIds: [],
      isEnabled: true,
      state: "active",
      lastEvaluatedAt: now,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "pm-006",
      organizationId: "org-001",
      name: "K8s Pod Stability Forecast",
      description: "Detects pod instability trends",
      resourceType: "pod",
      algorithm: "holt-winters",
      horizons: ["1h", "6h"],
      lookbackMultiplier: 2.0,
      alertThreshold: 0.8,
      holtWintersConfig: { alpha: 0.4, beta: 0.2, gamma: 0.15 },
      notificationChannelIds: [],
      isEnabled: true,
      state: "active",
      lastEvaluatedAt: now,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

function mockPredictions(): Prediction[] {
  const now = new Date().toISOString();
  return [
    {
      organizationId: "org-001",
      predictionModelId: "pm-001",
      resourceType: "cpu",
      resourceIdentifier: "CPU Capacity Forecasting",
      algorithm: "linear-regression",
      horizon: "24h",
      predictedValue: 78.4,
      failureProbability: 0.82,
      timeToFailureSeconds: 86400,
      confidenceUpper: 84.2,
      confidenceLower: 72.6,
      rSquared: 0.91,
      healthScore: 52,
      healthStatus: "degrading",
      timestamp: now,
    },
    {
      organizationId: "org-001",
      predictionModelId: "pm-003",
      resourceType: "disk",
      resourceIdentifier: "Disk Exhaustion Forecast",
      algorithm: "linear-regression",
      horizon: "7d",
      predictedValue: 91.3,
      failureProbability: 0.95,
      timeToFailureSeconds: 432000,
      confidenceUpper: 94.1,
      confidenceLower: 88.5,
      rSquared: 0.97,
      healthScore: 18,
      healthStatus: "failing",
      timestamp: now,
    },
    {
      organizationId: "org-001",
      predictionModelId: "pm-002",
      resourceType: "memory",
      resourceIdentifier: "Memory Pressure Prediction",
      algorithm: "holt-winters",
      horizon: "6h",
      predictedValue: 64.7,
      failureProbability: 0.52,
      timeToFailureSeconds: null,
      confidenceUpper: 70.1,
      confidenceLower: 59.3,
      rSquared: 0.78,
      healthScore: 68,
      healthStatus: "warning",
      timestamp: now,
    },
  ];
}

function mockHealthScores(): HealthScore[] {
  const now = new Date().toISOString();
  return [
    { resourceType: "cpu", resourceIdentifier: "prod-node-01", avgHealthScore: 52, minHealthScore: 48, maxHealthScore: 61, predictionCount: 12, hour: now },
    { resourceType: "disk", resourceIdentifier: "/dev/sda1", avgHealthScore: 18, minHealthScore: 15, maxHealthScore: 22, predictionCount: 8, hour: now },
    { resourceType: "memory", resourceIdentifier: "prod-node-01", avgHealthScore: 68, minHealthScore: 64, maxHealthScore: 75, predictionCount: 10, hour: now },
    { resourceType: "node", resourceIdentifier: "k8s-node-01", avgHealthScore: 74, minHealthScore: 70, maxHealthScore: 82, predictionCount: 6, hour: now },
    { resourceType: "pod", resourceIdentifier: "api-pod-xyz", avgHealthScore: 85, minHealthScore: 81, maxHealthScore: 89, predictionCount: 4, hour: now },
  ];
}

function mockPredictionTimeline(): PredictionTimelinePoint[] {
  const points: PredictionTimelinePoint[] = [];
  const now = Date.now();
  for (let i = 23; i >= 0; i--) {
    points.push({
      bucket: new Date(now - i * 3600000).toISOString(),
      avgFailureProbability: 0.4 + Math.random() * 0.4,
      avgHealthScore: 45 + Math.random() * 30,
      count: Math.floor(5 + Math.random() * 15),
    });
  }
  return points;
}

export const predictiveMaintenanceApi = {
  async listModels(query?: ListPredictionModelsQuery): Promise<ListPredictionModelsResponse> {
    if (config.useMock) {
      let data = mockPredictionModels();
      if (query?.resourceType) data = data.filter((m) => m.resourceType === query.resourceType);
      if (query?.search) data = data.filter((m) => m.name.toLowerCase().includes(query.search!.toLowerCase()));
      return { data, total: data.length, page: query?.page ?? 1, pageSize: query?.pageSize ?? 20 };
    }
    return iamClient.get<ListPredictionModelsResponse>(PREDICTIVE_MAINTENANCE_ENDPOINTS.MODELS, { params: query });
  },

  async getModel(id: string): Promise<PredictionModel> {
    if (config.useMock) {
      return mockPredictionModels().find((m) => m.id === id) ?? mockPredictionModels()[0];
    }
    return iamClient.get<PredictionModel>(PREDICTIVE_MAINTENANCE_ENDPOINTS.MODEL(id));
  },

  async createModel(data: CreatePredictionModelRequest): Promise<PredictionModel> {
    if (config.useMock) {
      const now = new Date().toISOString();
      return {
        id: `pm-${Date.now()}`,
        organizationId: "org-001",
        algorithm: "linear-regression",
        horizons: ["1h", "6h", "24h"],
        lookbackMultiplier: 2.0,
        alertThreshold: 0.9,
        holtWintersConfig: { alpha: 0.3, beta: 0.1, gamma: 0.1 },
        notificationChannelIds: [],
        isEnabled: true,
        state: "initializing",
        createdAt: now,
        updatedAt: now,
        ...data,
      };
    }
    return iamClient.post<PredictionModel>(PREDICTIVE_MAINTENANCE_ENDPOINTS.MODELS, data);
  },

  async updateModel(id: string, data: UpdatePredictionModelRequest): Promise<PredictionModel> {
    if (config.useMock) {
      const model = mockPredictionModels().find((m) => m.id === id) ?? mockPredictionModels()[0];
      return { ...model, ...data, updatedAt: new Date().toISOString() };
    }
    return iamClient.patch<PredictionModel>(PREDICTIVE_MAINTENANCE_ENDPOINTS.MODEL(id), data);
  },

  async deleteModel(id: string): Promise<void> {
    if (config.useMock) return;
    return iamClient.delete(PREDICTIVE_MAINTENANCE_ENDPOINTS.MODEL(id));
  },

  async toggleModel(id: string, enabled: boolean): Promise<PredictionModel> {
    if (config.useMock) {
      const model = mockPredictionModels().find((m) => m.id === id) ?? mockPredictionModels()[0];
      return { ...model, isEnabled: enabled };
    }
    return iamClient.post<PredictionModel>(PREDICTIVE_MAINTENANCE_ENDPOINTS.MODEL_TOGGLE(id), { enabled });
  },

  async runModel(id: string): Promise<{ evaluated: boolean; predictions: number }> {
    if (config.useMock) return { evaluated: true, predictions: 3 };
    return iamClient.post(PREDICTIVE_MAINTENANCE_ENDPOINTS.MODEL_RUN(id));
  },

  async listPredictions(query?: ListPredictionsQuery): Promise<ListPredictionsResponse> {
    if (config.useMock) {
      let data = mockPredictions();
      if (query?.resourceType) data = data.filter((p) => p.resourceType === query.resourceType);
      return { data, total: data.length, page: query?.page ?? 1, pageSize: query?.pageSize ?? 20 };
    }
    return iamClient.get<ListPredictionsResponse>(PREDICTIVE_MAINTENANCE_ENDPOINTS.PREDICTIONS, { params: query });
  },

  async getTimeline(query?: ListPredictionsQuery): Promise<PredictionTimelinePoint[]> {
    if (config.useMock) return mockPredictionTimeline();
    return iamClient.get<PredictionTimelinePoint[]>(PREDICTIVE_MAINTENANCE_ENDPOINTS.PREDICTIONS_TIMELINE, { params: query });
  },

  async getHealthScores(query?: ListPredictionsQuery): Promise<HealthScore[]> {
    if (config.useMock) return mockHealthScores();
    return iamClient.get<HealthScore[]>(PREDICTIVE_MAINTENANCE_ENDPOINTS.PREDICTIONS_HEALTH_SCORES, { params: query });
  },

  async summarize(id: string): Promise<{ summary: string }> {
    if (config.useMock) return { summary: "LLM prediction summary generated successfully." };
    return iamClient.post<{ summary: string }>(PREDICTIVE_MAINTENANCE_ENDPOINTS.PREDICTION_SUMMARIZE(id));
  },
};
