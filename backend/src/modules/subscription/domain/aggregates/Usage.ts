/**
 * Usage Aggregate
 * Tracks resource usage for billing and limit enforcement
 */

export enum UsageMetricType {
  LOG_INGESTION_GB = 'log_ingestion_gb',
  METRIC_DATA_POINTS = 'metric_data_points',
  TRACE_SPANS = 'trace_spans',
  API_CALLS = 'api_calls',
  USERS = 'users',
  DASHBOARDS = 'dashboards',
  ALERT_RULES = 'alert_rules',
  API_KEYS = 'api_keys',
}

export interface UsageRecord {
  metricType: UsageMetricType;
  value: number;
  timestamp: Date;
}

export interface UsageProps {
  id: string;
  organizationId: string;
  subscriptionId: string;
  periodStart: Date;
  periodEnd: Date;
  metrics: Map<UsageMetricType, number>;
  lastUpdated: Date;
  createdAt: Date;
}

export class Usage {
  private props: UsageProps;

  private constructor(props: UsageProps) {
    this.props = props;
  }

  // Factory method
  static create(
    props: Omit<UsageProps, 'metrics' | 'lastUpdated' | 'createdAt'>,
  ): Usage {
    const now = new Date();
    return new Usage({
      ...props,
      metrics: new Map<UsageMetricType, number>(),
      lastUpdated: now,
      createdAt: now,
    });
  }

  static reconstitute(props: UsageProps): Usage {
    return new Usage(props);
  }

  // Getters
  get id(): string {
    return this.props.id;
  }

  get organizationId(): string {
    return this.props.organizationId;
  }

  get subscriptionId(): string {
    return this.props.subscriptionId;
  }

  get periodStart(): Date {
    return this.props.periodStart;
  }

  get periodEnd(): Date {
    return this.props.periodEnd;
  }

  get metrics(): Map<UsageMetricType, number> {
    return new Map(this.props.metrics);
  }

  get lastUpdated(): Date {
    return this.props.lastUpdated;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  // Business methods
  getMetricValue(metricType: UsageMetricType): number {
    return this.props.metrics.get(metricType) || 0;
  }

  getAllMetrics(): Record<string, number> {
    const result: Record<string, number> = {};
    this.props.metrics.forEach((value, key) => {
      result[key] = value;
    });
    return result;
  }

  isWithinPeriod(date: Date = new Date()): boolean {
    return date >= this.props.periodStart && date <= this.props.periodEnd;
  }

  getDaysRemaining(): number {
    const now = new Date();
    const diff = this.props.periodEnd.getTime() - now.getTime();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  }

  getUsagePercentage(metricType: UsageMetricType, limit: number | null): number {
    if (limit === null || limit === 0) return 0;
    const current = this.getMetricValue(metricType);
    return Math.round((current / limit) * 100);
  }

  // Mutations
  incrementMetric(metricType: UsageMetricType, amount: number = 1): void {
    const current = this.props.metrics.get(metricType) || 0;
    this.props.metrics.set(metricType, current + amount);
    this.props.lastUpdated = new Date();
  }

  setMetric(metricType: UsageMetricType, value: number): void {
    this.props.metrics.set(metricType, value);
    this.props.lastUpdated = new Date();
  }

  decrementMetric(metricType: UsageMetricType, amount: number = 1): void {
    const current = this.props.metrics.get(metricType) || 0;
    this.props.metrics.set(metricType, Math.max(0, current - amount));
    this.props.lastUpdated = new Date();
  }

  resetMetrics(): void {
    this.props.metrics.clear();
    this.props.lastUpdated = new Date();
  }

  toJSON(): Omit<UsageProps, 'metrics'> & { metrics: Record<string, number> } {
    return {
      id: this.props.id,
      organizationId: this.props.organizationId,
      subscriptionId: this.props.subscriptionId,
      periodStart: this.props.periodStart,
      periodEnd: this.props.periodEnd,
      metrics: this.getAllMetrics(),
      lastUpdated: this.props.lastUpdated,
      createdAt: this.props.createdAt,
    };
  }
}

/**
 * Usage Snapshot for historical tracking
 */
export interface UsageSnapshotProps {
  id: string;
  organizationId: string;
  subscriptionId: string;
  periodStart: Date;
  periodEnd: Date;
  metrics: Record<string, number>;
  snapshotAt: Date;
  createdAt: Date;
}

export class UsageSnapshot {
  private props: UsageSnapshotProps;

  private constructor(props: UsageSnapshotProps) {
    this.props = props;
  }

  static createFromUsage(id: string, usage: Usage): UsageSnapshot {
    const now = new Date();
    return new UsageSnapshot({
      id,
      organizationId: usage.organizationId,
      subscriptionId: usage.subscriptionId,
      periodStart: usage.periodStart,
      periodEnd: usage.periodEnd,
      metrics: usage.getAllMetrics(),
      snapshotAt: now,
      createdAt: now,
    });
  }

  static reconstitute(props: UsageSnapshotProps): UsageSnapshot {
    return new UsageSnapshot(props);
  }

  get id(): string {
    return this.props.id;
  }

  get organizationId(): string {
    return this.props.organizationId;
  }

  get subscriptionId(): string {
    return this.props.subscriptionId;
  }

  get periodStart(): Date {
    return this.props.periodStart;
  }

  get periodEnd(): Date {
    return this.props.periodEnd;
  }

  get metrics(): Record<string, number> {
    return { ...this.props.metrics };
  }

  get snapshotAt(): Date {
    return this.props.snapshotAt;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  toJSON(): UsageSnapshotProps {
    return { ...this.props };
  }
}
