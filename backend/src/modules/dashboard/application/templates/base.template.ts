import {
  WidgetType,
  VariableType,
  DashboardLayoutType,
  DataSourceType,
  WidgetConfigProps,
  DashboardVariableProps,
} from "../../domain";

/**
 * Dashboard template categories
 */
export enum TemplateCategory {
  INFRASTRUCTURE = "infrastructure",
  APPLICATION = "application",
  KUBERNETES = "kubernetes",
  DATABASE = "database",
  MESSAGING = "messaging",
  NETWORK = "network",
  CLOUD = "cloud",
  BUSINESS = "business",
  CUSTOM = "custom",
}

/**
 * Dashboard template definition
 */
export interface DashboardTemplate {
  id: string;
  name: string;
  description: string;
  category: TemplateCategory;
  tags: string[];
  thumbnailUrl?: string;
  layout: { type: DashboardLayoutType; columns?: number };
  widgets: WidgetConfigProps[];
  variables: DashboardVariableProps[];
  timeRange: { from: string; to: string };
  refreshInterval: number;
}

/**
 * Dashboard export format (JSON)
 */
export interface DashboardExportFormat {
  version: string;
  exportedAt: string;
  dashboard: {
    name: string;
    description?: string;
    layout: { type: DashboardLayoutType; columns?: number };
    widgets: WidgetConfigProps[];
    variables: DashboardVariableProps[];
    timeRange: { from: string; to: string };
    refreshInterval: number;
    tags: string[];
  };
  metadata?: {
    source?: string;
    author?: string;
    category?: string;
  };
}

/**
 * Helper functions to create widgets
 */
export function createStatWidget(
  id: string,
  title: string,
  x: number,
  y: number,
  w: number,
  h: number,
  query: string,
  options?: { unit?: string; decimals?: number },
): WidgetConfigProps {
  return {
    id,
    title,
    type: WidgetType.STAT,
    position: { x, y, w, h },
    queries: [{ dataSource: DataSourceType.PROMETHEUS, query, refId: "A" }],
    visualization: {
      unit: options?.unit || "short",
      decimals: options?.decimals ?? 2,
    },
  };
}

export function createGaugeWidget(
  id: string,
  title: string,
  x: number,
  y: number,
  w: number,
  h: number,
  query: string,
  thresholds?: { value: number; color: string }[],
): WidgetConfigProps {
  return {
    id,
    title,
    type: WidgetType.GAUGE,
    position: { x, y, w, h },
    queries: [{ dataSource: DataSourceType.PROMETHEUS, query, refId: "A" }],
    visualization: {
      thresholds: {
        mode: "absolute",
        steps: thresholds || [
          { value: 0, color: "green" },
          { value: 70, color: "yellow" },
          { value: 90, color: "red" },
        ],
      },
    },
  };
}

export function createTimeSeriesWidget(
  id: string,
  title: string,
  x: number,
  y: number,
  w: number,
  h: number,
  query: string,
  options?: { legendPosition?: "bottom" | "right" | "hidden" },
): WidgetConfigProps {
  return {
    id,
    title,
    type: WidgetType.TIMESERIES,
    position: { x, y, w, h },
    queries: [{ dataSource: DataSourceType.PROMETHEUS, query, refId: "A" }],
    visualization: {
      legend: { show: true, position: options?.legendPosition || "bottom" },
      axes: { x: { show: true }, y: { show: true } },
    },
  };
}

export function createTableWidget(
  id: string,
  title: string,
  x: number,
  y: number,
  w: number,
  h: number,
  query: string,
): WidgetConfigProps {
  return {
    id,
    title,
    type: WidgetType.TABLE,
    position: { x, y, w, h },
    queries: [{ dataSource: DataSourceType.PROMETHEUS, query, refId: "A" }],
  };
}

export function createPieWidget(
  id: string,
  title: string,
  x: number,
  y: number,
  w: number,
  h: number,
  query: string,
): WidgetConfigProps {
  return {
    id,
    title,
    type: WidgetType.PIE,
    position: { x, y, w, h },
    queries: [{ dataSource: DataSourceType.PROMETHEUS, query, refId: "A" }],
  };
}

export function createBarWidget(
  id: string,
  title: string,
  x: number,
  y: number,
  w: number,
  h: number,
  query: string,
): WidgetConfigProps {
  return {
    id,
    title,
    type: WidgetType.BAR,
    position: { x, y, w, h },
    queries: [{ dataSource: DataSourceType.PROMETHEUS, query, refId: "A" }],
  };
}

export function createLogsWidget(
  id: string,
  title: string,
  x: number,
  y: number,
  w: number,
  h: number,
  query?: string,
): WidgetConfigProps {
  return {
    id,
    title,
    type: WidgetType.LOGS,
    position: { x, y, w, h },
    queries: [
      {
        dataSource: DataSourceType.LOKI,
        query: query || '{service="$service"} |= ""',
        refId: "A",
      },
    ],
  };
}

export function createTracesWidget(
  id: string,
  title: string,
  x: number,
  y: number,
  w: number,
  h: number,
): WidgetConfigProps {
  return {
    id,
    title,
    type: WidgetType.TRACES,
    position: { x, y, w, h },
    queries: [
      {
        dataSource: DataSourceType.JAEGER,
        query: "service=$service",
        refId: "A",
      },
    ],
  };
}

export function createServiceMapWidget(
  id: string,
  title: string,
  x: number,
  y: number,
  w: number,
  h: number,
): WidgetConfigProps {
  return {
    id,
    title,
    type: WidgetType.SERVICE_MAP,
    position: { x, y, w, h },
    queries: [],
  };
}

export function createAlertListWidget(
  id: string,
  title: string,
  x: number,
  y: number,
  w: number,
  h: number,
): WidgetConfigProps {
  return {
    id,
    title,
    type: WidgetType.ALERT_LIST,
    position: { x, y, w, h },
    queries: [],
  };
}

export function createVariable(
  name: string,
  type: VariableType,
  query?: string,
  options?: string[],
): DashboardVariableProps {
  return {
    name,
    type,
    label: name.charAt(0).toUpperCase() + name.slice(1).replace(/_/g, " "),
    query: type === VariableType.QUERY ? query : undefined,
    options: type === VariableType.CUSTOM ? options : undefined,
    multi: false,
    includeAll: true,
  };
}
