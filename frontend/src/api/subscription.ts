/**
 * Subscription API client
 * TASK-10: Frontend API client for Subscription module
 */

import { collectorClient } from "./collector";
import { config } from "@/config";
import type {
  Plan,
  PlanResponse,
  Subscription,
  SubscriptionResponse,
  Usage,
  UsageResponse,
  Invoice,
  InvoiceResponse,
  CreateSubscriptionRequest,
  ChangePlanRequest,
  CancelSubscriptionRequest,
  PauseSubscriptionRequest,
  IncrementUsageRequest,
  ListInvoicesQuery,
  UsageMetricType,
  InvoiceStatus,
} from "@/types/subscription";
import {
  transformPlan,
  transformSubscription,
  transformUsage,
  transformInvoice,
} from "@/types/subscription";

// ==================== ENDPOINTS ====================

export const SUBSCRIPTION_ENDPOINTS = {
  // Plans
  PLANS: "/api/v2/subscription/plans",
  PLAN: (id: string) => `/api/v2/subscription/plans/${id}`,

  // Subscription
  SUBSCRIPTION: "/api/v2/subscription",
  CHANGE_PLAN: "/api/v2/subscription/plan",
  CANCEL: "/api/v2/subscription/cancel",
  REACTIVATE: "/api/v2/subscription/reactivate",
  PAUSE: "/api/v2/subscription/pause",
  RESUME: "/api/v2/subscription/resume",

  // Usage
  USAGE: "/api/v2/subscription/usage",
  USAGE_CHECK: (metricType: string) =>
    `/api/v2/subscription/usage/check/${metricType}`,
  USAGE_INCREMENT: "/api/v2/subscription/usage/increment",

  // Invoices
  INVOICES: "/api/v2/subscription/invoices",
  INVOICE: (id: string) => `/api/v2/subscription/invoices/${id}`,
} as const;

// ==================== MOCK DATA ====================

function generateMockPlans(): Plan[] {
  return [
    {
      id: "plan-free",
      name: "Free",
      type: "FREE",
      description: "Get started with basic observability",
      features: [
        {
          name: "Data Retention",
          code: "DATA_RETENTION_DAYS",
          limit: 7,
          unit: "days",
        },
        {
          name: "Log Ingestion",
          code: "LOG_INGESTION_GB",
          limit: 1,
          unit: "GB/month",
        },
        {
          name: "Metric Points",
          code: "METRIC_DATA_POINTS",
          limit: 100000,
          unit: "points/month",
        },
        {
          name: "Trace Spans",
          code: "TRACE_SPANS",
          limit: 10000,
          unit: "spans/month",
        },
        { name: "Users", code: "USERS", limit: 2 },
        { name: "Dashboards", code: "DASHBOARDS", limit: 3 },
        { name: "Alert Rules", code: "ALERT_RULES", limit: 5 },
        { name: "API Keys", code: "API_KEYS", limit: 2 },
      ],
      pricing: [
        { billingCycle: "MONTHLY", amount: 0, currency: "USD" },
        { billingCycle: "YEARLY", amount: 0, currency: "USD" },
      ],
      isActive: true,
      isDefault: true,
      trialDays: 0,
      monthlyPrice: 0,
      yearlyPrice: 0,
    },
    {
      id: "plan-starter",
      name: "Starter",
      type: "STARTER",
      description: "For growing teams",
      features: [
        {
          name: "Data Retention",
          code: "DATA_RETENTION_DAYS",
          limit: 30,
          unit: "days",
        },
        {
          name: "Log Ingestion",
          code: "LOG_INGESTION_GB",
          limit: 10,
          unit: "GB/month",
        },
        {
          name: "Metric Points",
          code: "METRIC_DATA_POINTS",
          limit: 1000000,
          unit: "points/month",
        },
        {
          name: "Trace Spans",
          code: "TRACE_SPANS",
          limit: 100000,
          unit: "spans/month",
        },
        { name: "Users", code: "USERS", limit: 5 },
        { name: "Dashboards", code: "DASHBOARDS", limit: 10 },
        { name: "Alert Rules", code: "ALERT_RULES", limit: 20 },
        { name: "API Keys", code: "API_KEYS", limit: 5 },
        { name: "SSO", code: "SSO" },
      ],
      pricing: [
        { billingCycle: "MONTHLY", amount: 4900, currency: "USD" },
        {
          billingCycle: "YEARLY",
          amount: 49000,
          currency: "USD",
          discountPercent: 20,
        },
      ],
      isActive: true,
      isDefault: false,
      trialDays: 14,
      monthlyPrice: 4900,
      yearlyPrice: 49000,
    },
    {
      id: "plan-professional",
      name: "Professional",
      type: "PROFESSIONAL",
      description: "For scaling organizations",
      features: [
        {
          name: "Data Retention",
          code: "DATA_RETENTION_DAYS",
          limit: 90,
          unit: "days",
        },
        {
          name: "Log Ingestion",
          code: "LOG_INGESTION_GB",
          limit: 100,
          unit: "GB/month",
        },
        {
          name: "Metric Points",
          code: "METRIC_DATA_POINTS",
          limit: 10000000,
          unit: "points/month",
        },
        {
          name: "Trace Spans",
          code: "TRACE_SPANS",
          limit: 1000000,
          unit: "spans/month",
        },
        { name: "Users", code: "USERS", limit: 20 },
        { name: "Dashboards", code: "DASHBOARDS", limit: 50 },
        { name: "Alert Rules", code: "ALERT_RULES", limit: 100 },
        { name: "API Keys", code: "API_KEYS", limit: 20 },
        { name: "SSO", code: "SSO" },
        { name: "Custom Retention", code: "CUSTOM_RETENTION" },
        { name: "Audit Logs", code: "AUDIT_LOGS" },
      ],
      pricing: [
        { billingCycle: "MONTHLY", amount: 19900, currency: "USD" },
        {
          billingCycle: "YEARLY",
          amount: 199000,
          currency: "USD",
          discountPercent: 20,
        },
      ],
      isActive: true,
      isDefault: false,
      trialDays: 14,
      monthlyPrice: 19900,
      yearlyPrice: 199000,
    },
    {
      id: "plan-enterprise",
      name: "Enterprise",
      type: "ENTERPRISE",
      description:
        "For large organizations requiring dedicated infrastructure, custom SLAs, and premium support with unlimited scale",
      features: [
        {
          name: "Data Retention",
          code: "DATA_RETENTION_DAYS",
          limit: 365,
          unit: "days",
        },
        { name: "Log Ingestion", code: "LOG_INGESTION_GB", limit: -1 },
        { name: "Metric Points", code: "METRIC_DATA_POINTS", limit: -1 },
        { name: "Trace Spans", code: "TRACE_SPANS", limit: -1 },
        { name: "Users", code: "USERS", limit: -1 },
        { name: "Dashboards", code: "DASHBOARDS", limit: -1 },
        { name: "Alert Rules", code: "ALERT_RULES", limit: -1 },
        { name: "API Keys", code: "API_KEYS", limit: -1 },
        { name: "SSO", code: "SSO" },
        { name: "Custom Retention", code: "CUSTOM_RETENTION" },
        { name: "Audit Logs", code: "AUDIT_LOGS" },
        { name: "SLA", code: "SLA" },
        { name: "Dedicated Support", code: "DEDICATED_SUPPORT" },
        { name: "Custom Integrations", code: "CUSTOM_INTEGRATIONS" },
        { name: "Multi-Region", code: "MULTI_REGION" },
        { name: "SAML/OIDC SSO", code: "ADVANCED_SSO" },
        { name: "Priority Ingestion", code: "PRIORITY_INGESTION" },
        { name: "Data Export API", code: "DATA_EXPORT" },
      ],
      pricing: [
        { billingCycle: "MONTHLY", amount: 200000, currency: "USD" },
        {
          billingCycle: "YEARLY",
          amount: 2000000,
          currency: "USD",
          discountPercent: 17,
        },
      ],
      isActive: true,
      isDefault: false,
      trialDays: 30,
      monthlyPrice: 200000,
      yearlyPrice: 2000000,
    },
  ];
}

function generateMockSubscription(): Subscription {
  const now = Date.now();
  const periodStart = now - 15 * 24 * 60 * 60 * 1000;
  const periodEnd = periodStart + 30 * 24 * 60 * 60 * 1000;

  return {
    id: "sub-123",
    organizationId: "org-devopscorner",
    planId: "plan-starter",
    planType: "STARTER",
    status: "ACTIVE",
    billingCycle: "MONTHLY",
    currentPeriodStart: periodStart,
    currentPeriodEnd: periodEnd,
    cancelAtPeriodEnd: false,
    daysRemainingInPeriod: 15,
    isActive: true,
    isTrialing: false,
    createdAt: now - 60 * 24 * 60 * 60 * 1000,
    updatedAt: now - 7 * 24 * 60 * 60 * 1000,
  };
}

function generateMockUsage(): Usage {
  const now = Date.now();
  const periodStart = now - 15 * 24 * 60 * 60 * 1000;
  const periodEnd = periodStart + 30 * 24 * 60 * 60 * 1000;

  return {
    id: "usage-123",
    organizationId: "org-devopscorner",
    subscriptionId: "sub-123",
    periodStart,
    periodEnd,
    daysRemaining: 15,
    metrics: {
      LOG_INGESTION_GB: 4.2,
      METRIC_DATA_POINTS: 456789,
      TRACE_SPANS: 34567,
      API_CALLS: 12345,
      USERS: 3,
      DASHBOARDS: 5,
      ALERT_RULES: 8,
      API_KEYS: 2,
    },
    lastUpdated: now,
  };
}

function generateMockInvoices(count: number): Invoice[] {
  const invoices: Invoice[] = [];
  const now = Date.now();
  const statuses: InvoiceStatus[] = ["PAID", "PAID", "PAID", "OPEN"];

  for (let i = 0; i < count; i++) {
    const periodStart = now - (i + 1) * 30 * 24 * 60 * 60 * 1000;
    const periodEnd = periodStart + 30 * 24 * 60 * 60 * 1000;
    const status = statuses[Math.min(i, statuses.length - 1)];

    invoices.push({
      id: `invoice-${i + 1}`,
      organizationId: "org-devopscorner",
      subscriptionId: "sub-123",
      invoiceNumber: `INV-2024-${String(i + 1).padStart(4, "0")}`,
      status,
      currency: "USD",
      subtotal: 4900,
      tax: 0,
      taxRate: 0,
      discount: 0,
      total: 4900,
      amountPaid: status === "PAID" ? 4900 : 0,
      amountDue: status === "PAID" ? 0 : 4900,
      formattedTotal: "$49.00",
      formattedAmountDue: status === "PAID" ? "$0.00" : "$49.00",
      lineItems: [
        {
          id: `line-${i + 1}`,
          description: "Starter Plan - Monthly",
          quantity: 1,
          unitAmount: 4900,
          amount: 4900,
          periodStart,
          periodEnd,
        },
      ],
      periodStart,
      periodEnd,
      dueDate: periodEnd,
      paidAt:
        status === "PAID" ? periodStart + 5 * 24 * 60 * 60 * 1000 : undefined,
      isOverdue: false,
      daysUntilDue: status === "PAID" ? 0 : 15,
      createdAt: periodStart,
    });
  }

  return invoices;
}

// ==================== API CLIENT ====================

export const subscriptionApi = {
  // ============ PLANS ============

  /**
   * List all available plans
   */
  async listPlans(): Promise<Plan[]> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      return generateMockPlans();
    }

    const response = await collectorClient.get<PlanResponse[]>(
      SUBSCRIPTION_ENDPOINTS.PLANS,
    );
    return response.data.map(transformPlan);
  },

  /**
   * Get a plan by ID
   */
  async getPlan(id: string): Promise<Plan> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      const plans = generateMockPlans();
      const plan = plans.find((p) => p.id === id);
      if (!plan) throw new Error("Plan not found");
      return plan;
    }

    const response = await collectorClient.get<PlanResponse>(
      SUBSCRIPTION_ENDPOINTS.PLAN(id),
    );
    return transformPlan(response.data);
  },

  // ============ SUBSCRIPTION ============

  /**
   * Get current organization subscription
   */
  async getSubscription(): Promise<Subscription | null> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      return generateMockSubscription();
    }

    const response = await collectorClient.get<SubscriptionResponse | null>(
      SUBSCRIPTION_ENDPOINTS.SUBSCRIPTION,
    );
    if (!response.data) return null;
    return transformSubscription(response.data);
  },

  /**
   * Create a subscription
   */
  async createSubscription(
    data: CreateSubscriptionRequest,
  ): Promise<Subscription> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      const sub = generateMockSubscription();
      return {
        ...sub,
        planType: data.planType || "FREE",
        billingCycle: data.billingCycle || "MONTHLY",
        isTrialing: data.withTrial !== false,
        status: data.withTrial !== false ? "TRIALING" : "ACTIVE",
      };
    }

    const response = await collectorClient.post<SubscriptionResponse>(
      SUBSCRIPTION_ENDPOINTS.SUBSCRIPTION,
      {
        planType: data.planType,
        billingCycle: data.billingCycle,
        withTrial: data.withTrial,
      },
    );
    return transformSubscription(response.data);
  },

  /**
   * Change subscription plan
   */
  async changePlan(data: ChangePlanRequest): Promise<Subscription> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      const sub = generateMockSubscription();
      return {
        ...sub,
        planType: data.planType,
        billingCycle: data.billingCycle || sub.billingCycle,
        updatedAt: Date.now(),
      };
    }

    const response = await collectorClient.put<SubscriptionResponse>(
      SUBSCRIPTION_ENDPOINTS.CHANGE_PLAN,
      {
        planType: data.planType,
        billingCycle: data.billingCycle,
        immediate: data.immediate,
      },
    );
    return transformSubscription(response.data);
  },

  /**
   * Cancel subscription
   */
  async cancelSubscription(
    data: CancelSubscriptionRequest = {},
  ): Promise<Subscription> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      const sub = generateMockSubscription();
      return {
        ...sub,
        status: data.immediate ? "CANCELED" : "ACTIVE",
        cancelAtPeriodEnd: !data.immediate,
        canceledAt: Date.now(),
        updatedAt: Date.now(),
      };
    }

    const response = await collectorClient.post<SubscriptionResponse>(
      SUBSCRIPTION_ENDPOINTS.CANCEL,
      {
        immediate: data.immediate,
        reason: data.reason,
      },
    );
    return transformSubscription(response.data);
  },

  /**
   * Reactivate canceled subscription
   */
  async reactivateSubscription(): Promise<Subscription> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      const sub = generateMockSubscription();
      return {
        ...sub,
        status: "ACTIVE",
        cancelAtPeriodEnd: false,
        canceledAt: undefined,
        updatedAt: Date.now(),
      };
    }

    const response = await collectorClient.post<SubscriptionResponse>(
      SUBSCRIPTION_ENDPOINTS.REACTIVATE,
    );
    return transformSubscription(response.data);
  },

  /**
   * Pause subscription
   */
  async pauseSubscription(
    data: PauseSubscriptionRequest = {},
  ): Promise<Subscription> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      const sub = generateMockSubscription();
      return {
        ...sub,
        status: "PAUSED",
        updatedAt: Date.now(),
      };
    }

    const response = await collectorClient.post<SubscriptionResponse>(
      SUBSCRIPTION_ENDPOINTS.PAUSE,
      {
        resumeAt: data.resumeAt,
      },
    );
    return transformSubscription(response.data);
  },

  /**
   * Resume paused subscription
   */
  async resumeSubscription(): Promise<Subscription> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      const sub = generateMockSubscription();
      return {
        ...sub,
        status: "ACTIVE",
        updatedAt: Date.now(),
      };
    }

    const response = await collectorClient.post<SubscriptionResponse>(
      SUBSCRIPTION_ENDPOINTS.RESUME,
    );
    return transformSubscription(response.data);
  },

  // ============ USAGE ============

  /**
   * Get current usage
   */
  async getUsage(): Promise<Usage | null> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      return generateMockUsage();
    }

    const response = await collectorClient.get<UsageResponse | null>(
      SUBSCRIPTION_ENDPOINTS.USAGE,
    );
    if (!response.data) return null;
    return transformUsage(response.data);
  },

  /**
   * Check usage limit for a specific metric
   */
  async checkUsageLimit(metricType: UsageMetricType): Promise<{
    allowed: boolean;
    current: number;
    limit?: number;
    percentUsed: number;
  }> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      const usage = generateMockUsage();
      const current = usage.metrics[metricType] || 0;
      const limits: Record<UsageMetricType, number | undefined> = {
        LOG_INGESTION_GB: 10,
        METRIC_DATA_POINTS: 1000000,
        TRACE_SPANS: 100000,
        EXEMPLARS: undefined,
        UPTIME_CHECKS: 50000,
        AUDIT_LOGS: undefined,
        KUBERNETES_METRICS: undefined,
        LLM_USAGE: undefined,
        NETWORK_MAP_CONNECTIONS: undefined,
        NETWORK_MAP_TRAFFIC: undefined,
        SERVICE_MAP_METRICS: undefined,
        SIGNAL_CORRELATIONS: undefined,
        VM_METRICS: undefined,
        API_CALLS: undefined,
        USERS: 5,
        DASHBOARDS: 10,
        ALERT_RULES: 20,
        API_KEYS: 5,
      };
      const limit = limits[metricType];
      const percentUsed = limit ? (current / limit) * 100 : 0;

      return {
        allowed: !limit || current < limit,
        current,
        limit,
        percentUsed,
      };
    }

    const response = await collectorClient.get<{
      allowed: boolean;
      current: number;
      limit?: number;
      percentUsed: number;
    }>(SUBSCRIPTION_ENDPOINTS.USAGE_CHECK(metricType));

    return {
      allowed: response.data.allowed,
      current: response.data.current,
      limit: response.data.limit,
      percentUsed: response.data.percentUsed,
    };
  },

  /**
   * Increment usage metric
   */
  async incrementUsage(data: IncrementUsageRequest): Promise<void> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      return;
    }

    await collectorClient.post(SUBSCRIPTION_ENDPOINTS.USAGE_INCREMENT, {
      metricType: data.metricType,
      amount: data.amount,
    });
  },

  // ============ INVOICES ============

  /**
   * List invoices
   */
  async listInvoices(query: ListInvoicesQuery = {}): Promise<Invoice[]> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      let invoices = generateMockInvoices(6);

      if (query.status) {
        invoices = invoices.filter((i) => i.status === query.status);
      }

      const offset = query.offset || 0;
      const limit = query.limit || 50;
      return invoices.slice(offset, offset + limit);
    }

    const response = await collectorClient.get<InvoiceResponse[]>(
      SUBSCRIPTION_ENDPOINTS.INVOICES,
      {
        params: {
          status: query.status,
          limit: query.limit,
          offset: query.offset,
        },
      },
    );

    return response.data.map(transformInvoice);
  },

  /**
   * Get invoice by ID
   */
  async getInvoice(id: string): Promise<Invoice> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      const invoices = generateMockInvoices(6);
      const invoice = invoices.find((i) => i.id === id);
      if (!invoice) throw new Error("Invoice not found");
      return invoice;
    }

    const response = await collectorClient.get<InvoiceResponse>(
      SUBSCRIPTION_ENDPOINTS.INVOICE(id),
    );
    return transformInvoice(response.data);
  },
};

export default subscriptionApi;
