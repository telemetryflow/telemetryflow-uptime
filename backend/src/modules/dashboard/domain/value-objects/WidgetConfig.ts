import { DomainError } from "@/shared/errors";
/**
 * Widget Types
 */
export enum WidgetType {
  TIMESERIES = "timeseries",
  GAUGE = "gauge",
  STAT = "stat",
  TABLE = "table",
  PIE = "pie",
  BAR = "bar",
  HEATMAP = "heatmap",
  LOGS = "logs",
  TRACES = "traces",
  TEXT = "text",
  ALERT_LIST = "alert_list",
  SERVICE_MAP = "service_map",
}

/**
 * Data Source Types
 */
export enum DataSourceType {
  METRICS = "metrics",
  LOGS = "logs",
  TRACES = "traces",
  ALERTS = "alerts",
  PROMETHEUS = "prometheus",
  LOKI = "loki",
  JAEGER = "jaeger",
}

/**
 * Dashboard Layout Types
 */
export enum DashboardLayoutType {
  GRID = "grid",
  ROWS = "rows",
}

/**
 * Widget Position
 */
export interface WidgetPosition {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Widget Query
 */
export interface WidgetQuery {
  dataSource: DataSourceType;
  query: string;
  expr?: string; // Expression alias for query (Prometheus-style)
  legendFormat?: string;
  refId?: string;
  variables?: Record<string, unknown>;
  filters?: Record<string, unknown>;
}

/**
 * Visualization Config
 */
export interface VisualizationConfig {
  // Common settings
  title?: string;
  description?: string;
  unit?: string;
  decimals?: number;
  noDataMessage?: string;

  // Color settings
  colorMode?: "palette" | "thresholds" | "fixed";
  colors?: string[];

  // Threshold settings
  thresholds?: {
    mode: "absolute" | "percentage";
    steps: Array<{ value: number; color: string }>;
  };

  // Legend settings
  legend?: {
    show: boolean;
    position: "bottom" | "right" | "hidden";
    displayMode?: "list" | "table";
  };

  // Axis settings (for timeseries, bar)
  axes?: {
    x?: { show: boolean; label?: string };
    y?: { show: boolean; label?: string; min?: number; max?: number };
  };

  // Table settings
  tableConfig?: {
    columns: Array<{
      field: string;
      header: string;
      width?: number;
      sortable?: boolean;
    }>;
    pageSize?: number;
  };

  // Gauge settings
  gaugeConfig?: {
    min: number;
    max: number;
    showThresholdLabels?: boolean;
    showThresholdMarkers?: boolean;
  };

  // Stat settings
  statConfig?: {
    graphMode?: "none" | "area" | "line";
    textMode?: "auto" | "value" | "name" | "value_and_name";
    orientation?: "horizontal" | "vertical";
  };
}

/**
 * Widget Configuration
 */
export interface WidgetConfigProps {
  id: string;
  type: WidgetType;
  title: string;
  description?: string;
  queries: WidgetQuery[];
  visualization?: VisualizationConfig;
  position: WidgetPosition;
  refreshInterval?: number; // in seconds, 0 = use dashboard default
  options?: Record<string, unknown>;
}

export class WidgetConfig {
  private constructor(
    private readonly id: string,
    private readonly type: WidgetType,
    private readonly title: string,
    private readonly description: string | undefined,
    private readonly queries: WidgetQuery[],
    private readonly visualization: VisualizationConfig,
    private readonly position: WidgetPosition,
    private readonly refreshInterval: number,
    private readonly options: Record<string, unknown> | undefined,
  ) {}

  static create(props: WidgetConfigProps): WidgetConfig {
    if (!props.id) {
      throw new DomainError("Widget ID is required", "WIDGET_ID_IS_REQUIRED");
    }
    if (!props.title) {
      throw new DomainError("Widget title is required", "WIDGET_TITLE_IS_REQUIRED");
    }
    if (!props.type) {
      throw new DomainError("Widget type is required", "WIDGET_TYPE_IS_REQUIRED");
    }

    return new WidgetConfig(
      props.id,
      props.type,
      props.title,
      props.description,
      props.queries || [],
      props.visualization || {},
      props.position || { x: 0, y: 0, w: 6, h: 4 },
      props.refreshInterval || 0,
      props.options,
    );
  }

  static fromJSON(json: WidgetConfigProps): WidgetConfig {
    return WidgetConfig.create(json);
  }

  toJSON(): WidgetConfigProps {
    return {
      id: this.id,
      type: this.type,
      title: this.title,
      description: this.description,
      queries: this.queries,
      visualization: this.visualization,
      position: this.position,
      refreshInterval: this.refreshInterval,
      options: this.options,
    };
  }

  getId(): string {
    return this.id;
  }

  getType(): WidgetType {
    return this.type;
  }

  getTitle(): string {
    return this.title;
  }

  getDescription(): string | undefined {
    return this.description;
  }

  getQueries(): WidgetQuery[] {
    return [...this.queries];
  }

  getVisualization(): VisualizationConfig {
    return { ...this.visualization };
  }

  getPosition(): WidgetPosition {
    return { ...this.position };
  }

  getRefreshInterval(): number {
    return this.refreshInterval;
  }

  getOptions(): Record<string, unknown> | undefined {
    return this.options ? { ...this.options } : undefined;
  }
}
