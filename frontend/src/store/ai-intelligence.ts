import { defineStore } from "pinia";
import { ref, computed } from "vue";
import {
  anomalyDetectionApi,
  correctiveMaintenanceApi,
  predictiveMaintenanceApi,
  costOptimizationApi,
} from "@/api/ai-intelligence";
import type {
  DetectionRule,
  AnomalyEvent,
  AnomalyStats,
  AnomalyTimelinePoint,
  ListDetectionRulesQuery,
  ListAnomalyEventsQuery,
  CreateDetectionRuleRequest,
  UpdateDetectionRuleRequest,
  RemediationPlan,
  RemediationStats,
  ListRemediationPlansQuery,
  GenerateRemediationPlanRequest,
  PredictionModel,
  Prediction,
  HealthScore,
  PredictionTimelinePoint,
  ListPredictionModelsQuery,
  ListPredictionsQuery,
  CreatePredictionModelRequest,
  UpdatePredictionModelRequest,
  CloudAccount,
  CostBudget,
  CostRecommendation,
  CostDataPoint,
  CreateCloudAccountRequest,
  UpdateCloudAccountRequest,
  CreateCostBudgetRequest,
  UpdateCostBudgetRequest,
  BudgetStatusResponse,
} from "@/types/ai-intelligence";

export const useAIIntelligenceStore = defineStore("ai-intelligence", () => {
  // ── State ─────────────────────────────────────────────────────────────────

  const rules = ref<DetectionRule[]>([]);
  const rulesTotal = ref(0);
  const rulesPage = ref(1);
  const rulesPageSize = ref(20);
  const rulesLoading = ref(false);
  const rulesError = ref<string | null>(null);

  const events = ref<AnomalyEvent[]>([]);
  const eventsTotal = ref(0);
  const eventsPage = ref(1);
  const eventsPageSize = ref(20);
  const eventsLoading = ref(false);
  const eventsError = ref<string | null>(null);

  const selectedRule = ref<DetectionRule | null>(null);
  const selectedEvent = ref<AnomalyEvent | null>(null);

  const stats = ref<AnomalyStats | null>(null);
  const statsLoading = ref(false);

  const timeline = ref<AnomalyTimelinePoint[]>([]);
  const timelineLoading = ref(false);

  const analyzeLoading = ref(false);
  const recomputeLoading = ref(false);

  // ── Getters ───────────────────────────────────────────────────────────────

  const activeRules = computed(() => rules.value.filter((r) => r.enabled));
  const criticalEvents = computed(() =>
    events.value.filter((e) => e.severity === "critical"),
  );
  const warningEvents = computed(() =>
    events.value.filter((e) => e.severity === "warning"),
  );

  // ── Actions — Detection Rules ─────────────────────────────────────────────

  async function fetchRules(params?: ListDetectionRulesQuery) {
    rulesLoading.value = true;
    rulesError.value = null;
    try {
      const res = await anomalyDetectionApi.listRules(params);
      rules.value = res.data;
      rulesTotal.value = res.total;
      rulesPage.value = res.page;
      rulesPageSize.value = res.pageSize;
    } catch (err) {
      rulesError.value =
        err instanceof Error ? err.message : "Failed to load detection rules";
    } finally {
      rulesLoading.value = false;
    }
  }

  async function fetchRule(id: string) {
    try {
      selectedRule.value = await anomalyDetectionApi.getRule(id);
    } catch (err) {
      rulesError.value =
        err instanceof Error ? err.message : "Failed to load rule";
    }
  }

  async function createRule(payload: CreateDetectionRuleRequest) {
    const rule = await anomalyDetectionApi.createRule(payload);
    rules.value.unshift(rule);
    rulesTotal.value += 1;
    return rule;
  }

  async function updateRule(id: string, payload: UpdateDetectionRuleRequest) {
    const updated = await anomalyDetectionApi.updateRule(id, payload);
    const idx = rules.value.findIndex((r) => r.id === id);
    if (idx !== -1) rules.value[idx] = updated;
    if (selectedRule.value?.id === id) selectedRule.value = updated;
    return updated;
  }

  async function deleteRule(id: string) {
    await anomalyDetectionApi.deleteRule(id);
    rules.value = rules.value.filter((r) => r.id !== id);
    rulesTotal.value = Math.max(0, rulesTotal.value - 1);
    if (selectedRule.value?.id === id) selectedRule.value = null;
  }

  async function toggleRule(id: string, enabled: boolean) {
    const updated = await anomalyDetectionApi.toggleRule(id, enabled);
    const idx = rules.value.findIndex((r) => r.id === id);
    if (idx !== -1) rules.value[idx] = updated;
    if (selectedRule.value?.id === id) selectedRule.value = updated;
    return updated;
  }

  async function recomputeBaseline(id: string) {
    recomputeLoading.value = true;
    try {
      const res = await anomalyDetectionApi.recomputeBaseline(id);
      // Update the rule's baseline status to "computing"
      const idx = rules.value.findIndex((r) => r.id === id);
      if (idx !== -1)
        rules.value[idx] = { ...rules.value[idx], baselineStatus: "computing" };
      return res;
    } finally {
      recomputeLoading.value = false;
    }
  }

  // ── Actions — Anomaly Events ───────────────────────────────────────────────

  async function fetchEvents(params?: ListAnomalyEventsQuery) {
    eventsLoading.value = true;
    eventsError.value = null;
    try {
      const res = await anomalyDetectionApi.listEvents(params);
      events.value = res.data;
      eventsTotal.value = res.total;
      eventsPage.value = res.page;
      eventsPageSize.value = res.pageSize;
    } catch (err) {
      eventsError.value =
        err instanceof Error ? err.message : "Failed to load anomaly events";
    } finally {
      eventsLoading.value = false;
    }
  }

  async function fetchEvent(id: string) {
    try {
      selectedEvent.value = await anomalyDetectionApi.getEvent(id);
    } catch (err) {
      eventsError.value =
        err instanceof Error ? err.message : "Failed to load event";
    }
  }

  async function analyzeEvent(id: string) {
    analyzeLoading.value = true;
    try {
      const res = await anomalyDetectionApi.analyzeEvent(id);
      if (res.ok && res.analysis) {
        // Attach analysis to the event in store
        const idx = events.value.findIndex((e) => e.id === id);
        if (idx !== -1)
          events.value[idx] = {
            ...events.value[idx],
            llmAnalysis: res.analysis,
          };
        if (selectedEvent.value?.id === id) {
          selectedEvent.value = {
            ...selectedEvent.value,
            llmAnalysis: res.analysis,
          };
        }
      }
      return res;
    } finally {
      analyzeLoading.value = false;
    }
  }

  // ── Actions — Stats & Timeline ────────────────────────────────────────────

  async function fetchStats() {
    statsLoading.value = true;
    try {
      stats.value = await anomalyDetectionApi.getStats();
    } finally {
      statsLoading.value = false;
    }
  }

  async function fetchTimeline(from?: string, to?: string, interval?: string) {
    timelineLoading.value = true;
    try {
      timeline.value = await anomalyDetectionApi.getTimeline(
        from,
        to,
        interval,
      );
    } finally {
      timelineLoading.value = false;
    }
  }

  function selectRule(rule: DetectionRule | null) {
    selectedRule.value = rule;
  }

  function selectEvent(event: AnomalyEvent | null) {
    selectedEvent.value = event;
  }

  function clearErrors() {
    rulesError.value = null;
    eventsError.value = null;
  }

  // ── Corrective Maintenance State ──────────────────────────────────────────

  const plans = ref<RemediationPlan[]>([]);
  const plansTotal = ref(0);
  const plansPage = ref(1);
  const plansPageSize = ref(20);
  const plansLoading = ref(false);
  const plansError = ref<string | null>(null);

  const selectedPlan = ref<RemediationPlan | null>(null);
  const remediationStats = ref<RemediationStats | null>(null);
  const remediationStatsLoading = ref(false);
  const planActionLoading = ref(false);

  const pendingApprovalPlans = computed(() =>
    plans.value.filter((p) => p.status === "proposed"),
  );

  // ── Corrective Maintenance Actions ────────────────────────────────────────

  async function fetchPlans(params?: ListRemediationPlansQuery) {
    plansLoading.value = true;
    plansError.value = null;
    try {
      const res = await correctiveMaintenanceApi.listPlans(params);
      plans.value = res.data;
      plansTotal.value = res.total;
      plansPage.value = res.page;
      plansPageSize.value = res.pageSize;
    } catch (err) {
      plansError.value =
        err instanceof Error ? err.message : "Failed to load remediation plans";
    } finally {
      plansLoading.value = false;
    }
  }

  async function fetchPlan(id: string) {
    try {
      selectedPlan.value = await correctiveMaintenanceApi.getPlan(id);
    } catch (err) {
      plansError.value =
        err instanceof Error ? err.message : "Failed to load plan";
    }
  }

  async function fetchRemediationStats() {
    remediationStatsLoading.value = true;
    try {
      remediationStats.value = await correctiveMaintenanceApi.getStats();
    } finally {
      remediationStatsLoading.value = false;
    }
  }

  async function generatePlan(payload: GenerateRemediationPlanRequest) {
    const plan = await correctiveMaintenanceApi.generate(payload);
    plans.value.unshift(plan);
    plansTotal.value += 1;
    return plan;
  }

  async function approvePlan(id: string) {
    planActionLoading.value = true;
    try {
      const updated = await correctiveMaintenanceApi.approve(id);
      _updatePlanInList(updated);
      return updated;
    } finally {
      planActionLoading.value = false;
    }
  }

  async function rejectPlan(id: string, comment?: string) {
    planActionLoading.value = true;
    try {
      const updated = await correctiveMaintenanceApi.reject(id, comment);
      _updatePlanInList(updated);
      return updated;
    } finally {
      planActionLoading.value = false;
    }
  }

  async function executePlan(id: string) {
    planActionLoading.value = true;
    try {
      const updated = await correctiveMaintenanceApi.execute(id);
      _updatePlanInList(updated);
      return updated;
    } finally {
      planActionLoading.value = false;
    }
  }

  async function completePlan(id: string) {
    planActionLoading.value = true;
    try {
      const updated = await correctiveMaintenanceApi.complete(id);
      _updatePlanInList(updated);
      return updated;
    } finally {
      planActionLoading.value = false;
    }
  }

  async function failPlan(id: string, reason: string) {
    planActionLoading.value = true;
    try {
      const updated = await correctiveMaintenanceApi.fail(id, reason);
      _updatePlanInList(updated);
      return updated;
    } finally {
      planActionLoading.value = false;
    }
  }

  function selectPlan(plan: RemediationPlan | null) {
    selectedPlan.value = plan;
  }

  function _updatePlanInList(updated: RemediationPlan) {
    const idx = plans.value.findIndex((p) => p.id === updated.id);
    if (idx !== -1) plans.value[idx] = updated;
    if (selectedPlan.value?.id === updated.id) selectedPlan.value = updated;
  }

  return {
    // State
    rules,
    rulesTotal,
    rulesPage,
    rulesPageSize,
    rulesLoading,
    rulesError,
    events,
    eventsTotal,
    eventsPage,
    eventsPageSize,
    eventsLoading,
    eventsError,
    selectedRule,
    selectedEvent,
    stats,
    statsLoading,
    timeline,
    timelineLoading,
    analyzeLoading,
    recomputeLoading,
    // Getters
    activeRules,
    criticalEvents,
    warningEvents,
    // Actions
    fetchRules,
    fetchRule,
    createRule,
    updateRule,
    deleteRule,
    toggleRule,
    recomputeBaseline,
    fetchEvents,
    fetchEvent,
    analyzeEvent,
    fetchStats,
    fetchTimeline,
    selectRule,
    selectEvent,
    clearErrors,
    // Corrective Maintenance
    plans,
    plansTotal,
    plansPage,
    plansPageSize,
    plansLoading,
    plansError,
    selectedPlan,
    remediationStats,
    remediationStatsLoading,
    planActionLoading,
    pendingApprovalPlans,
    fetchPlans,
    fetchPlan,
    fetchRemediationStats,
    generatePlan,
    approvePlan,
    rejectPlan,
    executePlan,
    completePlan,
    failPlan,
    selectPlan,
  };
});

// ── Predictive Maintenance Store ─────────────────────────────────────────────

export const usePredictiveMaintenanceStore = defineStore("predictive-maintenance", () => {
  const models = ref<PredictionModel[]>([]);
  const modelsTotal = ref(0);
  const modelsLoading = ref(false);
  const selectedModel = ref<PredictionModel | null>(null);

  const predictions = ref<Prediction[]>([]);
  const predictionsTotal = ref(0);
  const predictionsLoading = ref(false);
  const selectedPrediction = ref<Prediction | null>(null);

  const healthScores = ref<HealthScore[]>([]);
  const healthScoresLoading = ref(false);

  const timeline = ref<PredictionTimelinePoint[]>([]);
  const timelineLoading = ref(false);

  const enabledModels = computed(() => models.value.filter((m) => m.isEnabled));
  const criticalResources = computed(() =>
    healthScores.value.filter((h) => h.avgHealthScore < 40),
  );

  async function fetchModels(query?: ListPredictionModelsQuery) {
    modelsLoading.value = true;
    try {
      const res = await predictiveMaintenanceApi.listModels(query);
      models.value = res.data;
      modelsTotal.value = res.total;
    } finally {
      modelsLoading.value = false;
    }
  }

  async function createModel(data: CreatePredictionModelRequest) {
    const model = await predictiveMaintenanceApi.createModel(data);
    models.value.unshift(model);
    modelsTotal.value++;
    return model;
  }

  async function updateModel(id: string, data: UpdatePredictionModelRequest) {
    const updated = await predictiveMaintenanceApi.updateModel(id, data);
    const idx = models.value.findIndex((m) => m.id === id);
    if (idx >= 0) models.value[idx] = updated;
    return updated;
  }

  async function deleteModel(id: string) {
    await predictiveMaintenanceApi.deleteModel(id);
    models.value = models.value.filter((m) => m.id !== id);
    modelsTotal.value--;
  }

  async function toggleModel(id: string, enabled: boolean) {
    const updated = await predictiveMaintenanceApi.toggleModel(id, enabled);
    const idx = models.value.findIndex((m) => m.id === id);
    if (idx >= 0) models.value[idx] = updated;
    return updated;
  }

  async function runModel(id: string) {
    return predictiveMaintenanceApi.runModel(id);
  }

  async function fetchPredictions(query?: ListPredictionsQuery) {
    predictionsLoading.value = true;
    try {
      const res = await predictiveMaintenanceApi.listPredictions(query);
      predictions.value = res.data;
      predictionsTotal.value = res.total;
    } finally {
      predictionsLoading.value = false;
    }
  }

  async function fetchTimeline(query?: ListPredictionsQuery) {
    timelineLoading.value = true;
    try {
      timeline.value = await predictiveMaintenanceApi.getTimeline(query);
    } finally {
      timelineLoading.value = false;
    }
  }

  async function fetchHealthScores(query?: ListPredictionsQuery) {
    healthScoresLoading.value = true;
    try {
      healthScores.value = await predictiveMaintenanceApi.getHealthScores(query);
    } finally {
      healthScoresLoading.value = false;
    }
  }

  function selectModel(model: PredictionModel | null) {
    selectedModel.value = model;
  }

  function selectPrediction(prediction: Prediction | null) {
    selectedPrediction.value = prediction;
  }

  return {
    models, modelsTotal, modelsLoading, selectedModel,
    predictions, predictionsTotal, predictionsLoading, selectedPrediction,
    healthScores, healthScoresLoading,
    timeline, timelineLoading,
    enabledModels, criticalResources,
    fetchModels, createModel, updateModel, deleteModel, toggleModel, runModel,
    fetchPredictions, fetchTimeline, fetchHealthScores,
    selectModel, selectPrediction,
  };
});

// ── Cost Optimization Store ───────────────────────────────────────────────────

export const useCostOptimizationStore = defineStore("cost-optimization", () => {
  // Cloud Accounts
  const accounts = ref<CloudAccount[]>([]);
  const accountsTotal = ref(0);
  const accountsLoading = ref(false);
  const accountsError = ref<string | null>(null);

  // Cost Data
  const costBreakdown = ref<CostDataPoint[]>([]);
  const costTrend = ref<CostDataPoint[]>([]);
  const providerBreakdown = ref<{ provider: string; totalCostUsd: number }[]>([]);
  const topServices = ref<{ serviceName: string; provider: string; totalCostUsd: number }[]>([]);
  const costLoading = ref(false);

  // Budgets
  const budgets = ref<CostBudget[]>([]);
  const budgetsTotal = ref(0);
  const budgetsLoading = ref(false);
  const budgetsError = ref<string | null>(null);

  // Recommendations
  const recommendations = ref<CostRecommendation[]>([]);
  const recommendationsTotal = ref(0);
  const recommendationsLoading = ref(false);

  // Dashboard stats
  const totalMtdCost = ref(0);
  const openRecommendationsCount = ref(0);
  const totalSavingsOpportunity = ref(0);

  // Getters
  const activeAccounts = computed(() => accounts.value.filter((a) => a.isEnabled));
  const activeBudgets = computed(() => budgets.value.filter((b) => b.isEnabled));
  const openRecommendations = computed(() => recommendations.value.filter((r) => r.status === "open"));

  // Actions — Cloud Accounts
  async function fetchAccounts(params?: { page?: number; pageSize?: number; provider?: string; status?: string }) {
    accountsLoading.value = true;
    accountsError.value = null;
    try {
      const res = await costOptimizationApi.listAccounts(params);
      accounts.value = res.data;
      accountsTotal.value = res.total;
    } catch (err) {
      accountsError.value = err instanceof Error ? err.message : "Failed to load cloud accounts";
    } finally {
      accountsLoading.value = false;
    }
  }

  async function createAccount(payload: CreateCloudAccountRequest) {
    const account = await costOptimizationApi.createAccount(payload);
    accounts.value.unshift(account);
    accountsTotal.value += 1;
    return account;
  }

  async function updateAccount(id: string, payload: UpdateCloudAccountRequest) {
    const updated = await costOptimizationApi.updateAccount(id, payload);
    const idx = accounts.value.findIndex((a) => a.id === id);
    if (idx >= 0) accounts.value[idx] = updated;
    return updated;
  }

  async function deleteAccount(id: string) {
    await costOptimizationApi.deleteAccount(id);
    accounts.value = accounts.value.filter((a) => a.id !== id);
    accountsTotal.value = Math.max(0, accountsTotal.value - 1);
  }

  async function testConnection(id: string) {
    return costOptimizationApi.testConnection(id);
  }

  async function triggerSync(id: string) {
    return costOptimizationApi.triggerSync(id);
  }

  // Actions — Cost Analysis
  async function fetchCostBreakdown(from: string, to: string, groupBy?: string[]) {
    costLoading.value = true;
    try {
      costBreakdown.value = await costOptimizationApi.getBreakdown({ from, to, groupBy });
    } finally {
      costLoading.value = false;
    }
  }

  async function fetchCostTrend(from: string, to: string) {
    costLoading.value = true;
    try {
      costTrend.value = await costOptimizationApi.getTrend({ from, to });
    } finally {
      costLoading.value = false;
    }
  }

  async function fetchProviderBreakdown(from: string, to: string) {
    try {
      providerBreakdown.value = await costOptimizationApi.getCostByProvider({ from, to });
    } catch { /* handled by views */ }
  }

  async function fetchTopServices(from: string, to: string, limit?: number) {
    try {
      topServices.value = await costOptimizationApi.getTopServices({ from, to, limit });
    } catch { /* handled by views */ }
  }

  // Actions — Budgets
  async function fetchBudgets(params?: { page?: number; pageSize?: number }) {
    budgetsLoading.value = true;
    budgetsError.value = null;
    try {
      const res = await costOptimizationApi.listBudgets(params);
      budgets.value = res.data;
      budgetsTotal.value = res.total;
    } catch (err) {
      budgetsError.value = err instanceof Error ? err.message : "Failed to load budgets";
    } finally {
      budgetsLoading.value = false;
    }
  }

  async function createBudget(payload: CreateCostBudgetRequest) {
    const budget = await costOptimizationApi.createBudget(payload);
    budgets.value.unshift(budget);
    budgetsTotal.value += 1;
    return budget;
  }

  async function updateBudget(id: string, payload: UpdateCostBudgetRequest) {
    const updated = await costOptimizationApi.updateBudget(id, payload);
    const idx = budgets.value.findIndex((b) => b.id === id);
    if (idx >= 0) budgets.value[idx] = updated;
    return updated;
  }

  async function deleteBudget(id: string) {
    await costOptimizationApi.deleteBudget(id);
    budgets.value = budgets.value.filter((b) => b.id !== id);
    budgetsTotal.value = Math.max(0, budgetsTotal.value - 1);
  }

  async function fetchBudgetStatus(id: string): Promise<BudgetStatusResponse> {
    return costOptimizationApi.getBudgetStatus(id);
  }

  // Actions — Recommendations
  async function fetchRecommendations(params?: { page?: number; pageSize?: number; category?: string; status?: string }) {
    recommendationsLoading.value = true;
    try {
      const res = await costOptimizationApi.listRecommendations(params);
      recommendations.value = res.data;
      recommendationsTotal.value = res.total;
    } finally {
      recommendationsLoading.value = false;
    }
  }

  async function generateRecommendations() {
    return costOptimizationApi.generateRecommendations();
  }

  async function updateRecommendationStatus(id: string, status: "accepted" | "dismissed" | "implemented") {
    const updated = await costOptimizationApi.updateRecommendationStatus(id, status);
    const idx = recommendations.value.findIndex((r) => r.id === id);
    if (idx >= 0) recommendations.value[idx] = updated;
    return updated;
  }

  // Actions — Dashboard
  async function fetchDashboardSummary(from: string, to: string) {
    costLoading.value = true;
    try {
      const [trend, providers, services, recs] = await Promise.all([
        costOptimizationApi.getTrend({ from, to }),
        costOptimizationApi.getCostByProvider({ from, to }),
        costOptimizationApi.getTopServices({ from, to, limit: 5 }),
        costOptimizationApi.listRecommendations({ pageSize: 100, status: "open" }),
      ]);
      costTrend.value = trend;
      providerBreakdown.value = providers;
      topServices.value = services;
      totalMtdCost.value = providers.reduce((sum, p) => sum + p.totalCostUsd, 0);
      openRecommendationsCount.value = recs.total;
      totalSavingsOpportunity.value = recs.data.reduce(
        (sum, r) => sum + (r.estimatedMonthlySavings ?? 0), 0,
      );
    } finally {
      costLoading.value = false;
    }
  }

  return {
    // State
    accounts, accountsTotal, accountsLoading, accountsError,
    costBreakdown, costTrend, providerBreakdown, topServices, costLoading,
    budgets, budgetsTotal, budgetsLoading, budgetsError,
    recommendations, recommendationsTotal, recommendationsLoading,
    totalMtdCost, openRecommendationsCount, totalSavingsOpportunity,
    // Getters
    activeAccounts, activeBudgets, openRecommendations,
    // Actions — Accounts
    fetchAccounts, createAccount, updateAccount, deleteAccount, testConnection, triggerSync,
    // Actions — Cost Analysis
    fetchCostBreakdown, fetchCostTrend, fetchProviderBreakdown, fetchTopServices,
    // Actions — Budgets
    fetchBudgets, createBudget, updateBudget, deleteBudget, fetchBudgetStatus,
    // Actions — Recommendations
    fetchRecommendations, generateRecommendations, updateRecommendationStatus,
    // Actions — Dashboard
    fetchDashboardSummary,
  };
});
