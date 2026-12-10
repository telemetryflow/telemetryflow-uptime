/**
 * CollectionConfig Value Object
 *
 * Encapsulates all collection interval and behavior settings
 * for PostgreSQL database monitoring.
 */

export interface CollectionConfigProps {
  metricsIntervalSeconds: number;
  queryStatsIntervalSeconds: number;
  tableStatsIntervalSeconds: number;
  collectQueryText: boolean;
  maxQueryTextLength: number;
  collectExplainPlans: boolean;
  slowQueryThresholdMs: number;
  includeDatabases: string[];
  excludeDatabases: string[];
  excludeSchemas: string[];
  collectSystemTables: boolean;
}

export class CollectionConfig {
  readonly metricsIntervalSeconds: number;
  readonly queryStatsIntervalSeconds: number;
  readonly tableStatsIntervalSeconds: number;
  readonly collectQueryText: boolean;
  readonly maxQueryTextLength: number;
  readonly collectExplainPlans: boolean;
  readonly slowQueryThresholdMs: number;
  readonly includeDatabases: string[];
  readonly excludeDatabases: string[];
  readonly excludeSchemas: string[];
  readonly collectSystemTables: boolean;

  constructor(props: Partial<CollectionConfigProps> = {}) {
    this.metricsIntervalSeconds = props.metricsIntervalSeconds ?? 15;
    this.queryStatsIntervalSeconds = props.queryStatsIntervalSeconds ?? 60;
    this.tableStatsIntervalSeconds = props.tableStatsIntervalSeconds ?? 300;
    this.collectQueryText = props.collectQueryText ?? true;
    this.maxQueryTextLength = props.maxQueryTextLength ?? 4096;
    this.collectExplainPlans = props.collectExplainPlans ?? false;
    this.slowQueryThresholdMs = props.slowQueryThresholdMs ?? 1000;
    this.includeDatabases = props.includeDatabases ?? [];
    this.excludeDatabases = props.excludeDatabases ?? [];
    this.excludeSchemas = props.excludeSchemas ?? ['pg_catalog', 'information_schema'];
    this.collectSystemTables = props.collectSystemTables ?? false;
  }

  /**
   * Returns the config as a plain object for persistence.
   */
  toObject(): CollectionConfigProps {
    return {
      metricsIntervalSeconds: this.metricsIntervalSeconds,
      queryStatsIntervalSeconds: this.queryStatsIntervalSeconds,
      tableStatsIntervalSeconds: this.tableStatsIntervalSeconds,
      collectQueryText: this.collectQueryText,
      maxQueryTextLength: this.maxQueryTextLength,
      collectExplainPlans: this.collectExplainPlans,
      slowQueryThresholdMs: this.slowQueryThresholdMs,
      includeDatabases: this.includeDatabases,
      excludeDatabases: this.excludeDatabases,
      excludeSchemas: this.excludeSchemas,
      collectSystemTables: this.collectSystemTables,
    };
  }

  /**
   * Create a CollectionConfig from a plain object.
   */
  static fromObject(obj: Record<string, unknown>): CollectionConfig {
    return new CollectionConfig({
      metricsIntervalSeconds: obj.metricsIntervalSeconds as number | undefined,
      queryStatsIntervalSeconds: obj.queryStatsIntervalSeconds as number | undefined,
      tableStatsIntervalSeconds: obj.tableStatsIntervalSeconds as number | undefined,
      collectQueryText: obj.collectQueryText as boolean | undefined,
      maxQueryTextLength: obj.maxQueryTextLength as number | undefined,
      collectExplainPlans: obj.collectExplainPlans as boolean | undefined,
      slowQueryThresholdMs: obj.slowQueryThresholdMs as number | undefined,
      includeDatabases: (obj.includeDatabases as string[]) ?? [],
      excludeDatabases: (obj.excludeDatabases as string[]) ?? [],
      excludeSchemas: (obj.excludeSchemas as string[]) ?? [],
      collectSystemTables: obj.collectSystemTables as boolean | undefined,
    });
  }
}
