/**
 * Plan Aggregate
 * Represents a subscription plan with features and pricing
 */

export enum PlanType {
  FREE = "free",
  STARTER = "starter",
  PROFESSIONAL = "professional",
  ENTERPRISE = "enterprise",
  CUSTOM = "custom",
}

export enum BillingCycle {
  MONTHLY = "monthly",
  YEARLY = "yearly",
}

export interface PlanFeature {
  name: string;
  code: string;
  limit: number | null; // null = unlimited
  unit: string;
}

export interface PlanPricing {
  billingCycle: BillingCycle;
  amount: number; // in cents
  currency: string;
  discountPercent?: number;
}

export interface PlanProps {
  id: string;
  name: string;
  type: PlanType;
  description: string;
  features: PlanFeature[];
  pricing: PlanPricing[];
  isActive: boolean;
  isDefault: boolean;
  sortOrder: number;
  trialDays: number;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

export class Plan {
  private props: PlanProps;

  private constructor(props: PlanProps) {
    this.props = props;
  }

  // Factory method
  static create(props: Omit<PlanProps, "createdAt" | "updatedAt">): Plan {
    return new Plan({
      ...props,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  static reconstitute(props: PlanProps): Plan {
    return new Plan(props);
  }

  // Getters
  get id(): string {
    return this.props.id;
  }

  get name(): string {
    return this.props.name;
  }

  get type(): PlanType {
    return this.props.type;
  }

  get description(): string {
    return this.props.description;
  }

  get features(): PlanFeature[] {
    return this.props.features;
  }

  get pricing(): PlanPricing[] {
    return this.props.pricing;
  }

  get isActive(): boolean {
    return this.props.isActive;
  }

  get isDefault(): boolean {
    return this.props.isDefault;
  }

  get sortOrder(): number {
    return this.props.sortOrder;
  }

  get trialDays(): number {
    return this.props.trialDays;
  }

  get metadata(): Record<string, unknown> | undefined {
    return this.props.metadata;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  get updatedAt(): Date {
    return this.props.updatedAt;
  }

  // Business methods
  getPrice(billingCycle: BillingCycle): PlanPricing | undefined {
    return this.props.pricing.find((p) => p.billingCycle === billingCycle);
  }

  getMonthlyPrice(): number {
    const monthly = this.getPrice(BillingCycle.MONTHLY);
    if (monthly) return monthly.amount;

    const yearly = this.getPrice(BillingCycle.YEARLY);
    if (yearly) return Math.round(yearly.amount / 12);

    return 0;
  }

  getYearlyPrice(): number {
    const yearly = this.getPrice(BillingCycle.YEARLY);
    if (yearly) return yearly.amount;

    const monthly = this.getPrice(BillingCycle.MONTHLY);
    if (monthly) return monthly.amount * 12;

    return 0;
  }

  getFeatureLimit(featureCode: string): number | null {
    const feature = this.props.features.find((f) => f.code === featureCode);
    return feature?.limit ?? null;
  }

  hasFeature(featureCode: string): boolean {
    return this.props.features.some((f) => f.code === featureCode);
  }

  // Mutations
  activate(): void {
    this.props.isActive = true;
    this.props.updatedAt = new Date();
  }

  deactivate(): void {
    this.props.isActive = false;
    this.props.updatedAt = new Date();
  }

  setAsDefault(): void {
    this.props.isDefault = true;
    this.props.updatedAt = new Date();
  }

  removeDefault(): void {
    this.props.isDefault = false;
    this.props.updatedAt = new Date();
  }

  updatePricing(pricing: PlanPricing[]): void {
    this.props.pricing = pricing;
    this.props.updatedAt = new Date();
  }

  updateFeatures(features: PlanFeature[]): void {
    this.props.features = features;
    this.props.updatedAt = new Date();
  }

  update(
    updates: Partial<
      Pick<
        PlanProps,
        "name" | "description" | "trialDays" | "sortOrder" | "metadata"
      >
    >,
  ): void {
    if (updates.name !== undefined) this.props.name = updates.name;
    if (updates.description !== undefined)
      this.props.description = updates.description;
    if (updates.trialDays !== undefined)
      this.props.trialDays = updates.trialDays;
    if (updates.sortOrder !== undefined)
      this.props.sortOrder = updates.sortOrder;
    if (updates.metadata !== undefined) this.props.metadata = updates.metadata;
    this.props.updatedAt = new Date();
  }

  toJSON(): PlanProps {
    return { ...this.props };
  }
}

// Default plan features
export const DEFAULT_PLAN_FEATURES = {
  free: [
    { name: "Data Retention",         code: "data_retention_days",        limit: 7,       unit: "days" },
    { name: "Log Ingestion",           code: "log_ingestion_gb",           limit: 1,       unit: "GB/month" },
    { name: "Metric Data Points",      code: "metric_data_points",         limit: 100000,  unit: "points/month" },
    { name: "Trace Spans",             code: "trace_spans",                limit: 10000,   unit: "spans/month" },
    { name: "Exemplars",               code: "exemplars",                  limit: 50000,   unit: "records/month" },
    { name: "Uptime Checks",           code: "uptime_checks",              limit: 1000,    unit: "checks/month" },
    { name: "Audit Logs",              code: "audit_logs",                 limit: 5000,    unit: "records/month" },
    { name: "Kubernetes Metrics",      code: "kubernetes_metrics",         limit: 10000,   unit: "records/month" },
    { name: "LLM Usage",               code: "llm_usage",                  limit: 1000,    unit: "records/month" },
    { name: "Network Connections",     code: "network_map_connections",    limit: 5000,    unit: "records/month" },
    { name: "Network Traffic",         code: "network_map_traffic",        limit: 5000,    unit: "records/month" },
    { name: "Service Map Metrics",     code: "service_map_metrics",        limit: 5000,    unit: "records/month" },
    { name: "Signal Correlations",     code: "signal_correlations",        limit: 5000,    unit: "records/month" },
    { name: "VM Metrics",              code: "vm_metrics",                 limit: 10000,   unit: "records/month" },
    { name: "Users",                   code: "users",                      limit: 2,       unit: "users" },
    { name: "Dashboards",              code: "dashboards",                 limit: 3,       unit: "dashboards" },
    { name: "Alert Rules",             code: "alert_rules",                limit: 5,       unit: "rules" },
    { name: "API Keys",                code: "api_keys",                   limit: 2,       unit: "keys" },
  ],
  starter: [
    { name: "Data Retention",         code: "data_retention_days",        limit: 30,       unit: "days" },
    { name: "Log Ingestion",           code: "log_ingestion_gb",           limit: 10,       unit: "GB/month" },
    { name: "Metric Data Points",      code: "metric_data_points",         limit: 1000000,  unit: "points/month" },
    { name: "Trace Spans",             code: "trace_spans",                limit: 100000,   unit: "spans/month" },
    { name: "Exemplars",               code: "exemplars",                  limit: 500000,   unit: "records/month" },
    { name: "Uptime Checks",           code: "uptime_checks",              limit: 10000,    unit: "checks/month" },
    { name: "Audit Logs",              code: "audit_logs",                 limit: 50000,    unit: "records/month" },
    { name: "Kubernetes Metrics",      code: "kubernetes_metrics",         limit: 100000,   unit: "records/month" },
    { name: "LLM Usage",               code: "llm_usage",                  limit: 10000,    unit: "records/month" },
    { name: "Network Connections",     code: "network_map_connections",    limit: 50000,    unit: "records/month" },
    { name: "Network Traffic",         code: "network_map_traffic",        limit: 50000,    unit: "records/month" },
    { name: "Service Map Metrics",     code: "service_map_metrics",        limit: 50000,    unit: "records/month" },
    { name: "Signal Correlations",     code: "signal_correlations",        limit: 50000,    unit: "records/month" },
    { name: "VM Metrics",              code: "vm_metrics",                 limit: 100000,   unit: "records/month" },
    { name: "Users",                   code: "users",                      limit: 5,        unit: "users" },
    { name: "Dashboards",              code: "dashboards",                 limit: 10,       unit: "dashboards" },
    { name: "Alert Rules",             code: "alert_rules",                limit: 20,       unit: "rules" },
    { name: "API Keys",                code: "api_keys",                   limit: 5,        unit: "keys" },
    { name: "SSO",                     code: "sso",                        limit: 1,        unit: "enabled" },
  ],
  professional: [
    { name: "Data Retention",         code: "data_retention_days",        limit: 90,        unit: "days" },
    { name: "Log Ingestion",           code: "log_ingestion_gb",           limit: 100,       unit: "GB/month" },
    { name: "Metric Data Points",      code: "metric_data_points",         limit: 10000000,  unit: "points/month" },
    { name: "Trace Spans",             code: "trace_spans",                limit: 1000000,   unit: "spans/month" },
    { name: "Exemplars",               code: "exemplars",                  limit: 5000000,   unit: "records/month" },
    { name: "Uptime Checks",           code: "uptime_checks",              limit: 100000,    unit: "checks/month" },
    { name: "Audit Logs",              code: "audit_logs",                 limit: 500000,    unit: "records/month" },
    { name: "Kubernetes Metrics",      code: "kubernetes_metrics",         limit: 1000000,   unit: "records/month" },
    { name: "LLM Usage",               code: "llm_usage",                  limit: 100000,    unit: "records/month" },
    { name: "Network Connections",     code: "network_map_connections",    limit: 500000,    unit: "records/month" },
    { name: "Network Traffic",         code: "network_map_traffic",        limit: 500000,    unit: "records/month" },
    { name: "Service Map Metrics",     code: "service_map_metrics",        limit: 500000,    unit: "records/month" },
    { name: "Signal Correlations",     code: "signal_correlations",        limit: 500000,    unit: "records/month" },
    { name: "VM Metrics",              code: "vm_metrics",                 limit: 1000000,   unit: "records/month" },
    { name: "Users",                   code: "users",                      limit: 20,        unit: "users" },
    { name: "Dashboards",              code: "dashboards",                 limit: 50,        unit: "dashboards" },
    { name: "Alert Rules",             code: "alert_rules",                limit: 100,       unit: "rules" },
    { name: "API Keys",                code: "api_keys",                   limit: 20,        unit: "keys" },
    { name: "SSO",                     code: "sso",                        limit: 1,         unit: "enabled" },
    { name: "Custom Retention",        code: "custom_retention",           limit: 1,         unit: "enabled" },
    { name: "Incident Response (IRM)", code: "incident_response",          limit: 1,         unit: "enabled" },
  ],
  enterprise: [
    { name: "Data Retention",         code: "data_retention_days",        limit: 365,  unit: "days" },
    { name: "Log Ingestion",           code: "log_ingestion_gb",           limit: null, unit: "GB/month" },
    { name: "Metric Data Points",      code: "metric_data_points",         limit: null, unit: "points/month" },
    { name: "Trace Spans",             code: "trace_spans",                limit: null, unit: "spans/month" },
    { name: "Exemplars",               code: "exemplars",                  limit: null, unit: "records/month" },
    { name: "Uptime Checks",           code: "uptime_checks",              limit: null, unit: "checks/month" },
    { name: "Audit Logs",              code: "audit_logs",                 limit: null, unit: "records/month" },
    { name: "Kubernetes Metrics",      code: "kubernetes_metrics",         limit: null, unit: "records/month" },
    { name: "LLM Usage",               code: "llm_usage",                  limit: null, unit: "records/month" },
    { name: "Network Connections",     code: "network_map_connections",    limit: null, unit: "records/month" },
    { name: "Network Traffic",         code: "network_map_traffic",        limit: null, unit: "records/month" },
    { name: "Service Map Metrics",     code: "service_map_metrics",        limit: null, unit: "records/month" },
    { name: "Signal Correlations",     code: "signal_correlations",        limit: null, unit: "records/month" },
    { name: "VM Metrics",              code: "vm_metrics",                 limit: null, unit: "records/month" },
    { name: "Users",                   code: "users",                      limit: null, unit: "users" },
    { name: "Dashboards",              code: "dashboards",                 limit: null, unit: "dashboards" },
    { name: "Alert Rules",             code: "alert_rules",                limit: null, unit: "rules" },
    { name: "API Keys",                code: "api_keys",                   limit: null, unit: "keys" },
    { name: "SSO",                     code: "sso",                        limit: 1,    unit: "enabled" },
    { name: "Custom Retention",        code: "custom_retention",           limit: 1,    unit: "enabled" },
    { name: "SLA",                     code: "sla",                        limit: 1,    unit: "enabled" },
    { name: "Dedicated Support",       code: "dedicated_support",          limit: 1,    unit: "enabled" },
    { name: "Custom Integrations",     code: "custom_integrations",        limit: 1,    unit: "enabled" },
    { name: "Multi-Region",            code: "multi_region",               limit: 1,    unit: "enabled" },
    { name: "SAML/OIDC SSO",           code: "advanced_sso",               limit: 1,    unit: "enabled" },
    { name: "Priority Ingestion",      code: "priority_ingestion",         limit: 1,    unit: "enabled" },
    { name: "Data Export API",         code: "data_export",                limit: 1,    unit: "enabled" },
    { name: "Incident Response (IRM)", code: "incident_response",          limit: 1,    unit: "enabled" },
  ],
};
