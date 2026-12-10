/**
 * Reports API client
 * Frontend API client for Reporting module
 */

import { iamClient } from "./iam";
import { config } from "@/config";
import type {
  ReportDefinition,
  ReportDefinitionResponse,
  ReportExecution,
  ReportExecutionResponse,
  ReportStats,
  ReportType,
  ReportSchedule,
  ReportStatus,
  ReportSectionConfig,
  ReportResult,
  ReportSummary,
  ReportSectionData,
  CreateReportDefinitionRequest,
  UpdateReportDefinitionRequest,
  ListExecutionsQuery,
} from "@/types/report";
import {
  transformReportDefinition,
  transformReportExecution,
} from "@/types/report";

// ==================== ENDPOINTS ====================

export const REPORT_ENDPOINTS = {
  DEFINITIONS: "/reports/definitions",
  DEFINITION: (id: string) => `/reports/definitions/${id}`,
  GENERATE: (id: string) => `/reports/definitions/${id}/generate`,
  SEND_EMAIL: (id: string) => `/reports/definitions/${id}/send-email`,
  EXECUTIONS: "/reports/executions",
  EXECUTION: (id: string) => `/reports/executions/${id}`,
  STATS: "/reports/stats",
  TEST_SMTP: "/reports/test-smtp",
} as const;

// ==================== MOCK DATA ====================

const now = Date.now();
const day = 86400000;
const hour = 3600000;

/**
 * Generate time-series data points for charts
 */
function generateTimeSeries(
  points: number,
  baseValue: number,
  variance: number,
  startTime: number,
  intervalMs: number,
): Array<[number, number]> {
  const data: Array<[number, number]> = [];
  for (let i = 0; i < points; i++) {
    const timestamp = startTime + i * intervalMs;
    const value = baseValue + (Math.random() - 0.5) * 2 * variance;
    data.push([timestamp, Math.round(value * 100) / 100]);
  }
  return data;
}

/**
 * Generate utilization section data
 */
function generateUtilizationSection(
  periodStart: string,
  periodEnd: string,
): ReportSectionData {
  const start = new Date(periodStart).getTime();
  return {
    type: "utilization",
    title: "Resource Utilization",
    metrics: [
      {
        label: "CPU Average",
        value: 42,
        unit: "%",
        trend: -3.2,
        status: "good",
      },
      {
        label: "Memory Average",
        value: 61,
        unit: "%",
        trend: 2.1,
        status: "warning",
      },
      {
        label: "Disk Usage",
        value: 73,
        unit: "%",
        trend: 1.5,
        status: "warning",
      },
      {
        label: "Network Throughput",
        value: 850,
        unit: "Mbps",
        trend: 5.8,
        status: "good",
      },
    ],
    charts: [
      {
        title: "CPU Usage Over Time",
        type: "timeseries",
        series: [
          { name: "CPU %", data: generateTimeSeries(24, 42, 15, start, hour) },
        ],
      },
      {
        title: "Memory Usage Over Time",
        type: "timeseries",
        series: [
          {
            name: "Memory %",
            data: generateTimeSeries(24, 61, 10, start, hour),
          },
        ],
      },
    ],
    tables: [
      {
        title: "Top Resource Consumers",
        columns: [
          { key: "service", title: "Service" },
          { key: "cpu", title: "CPU %" },
          { key: "memory", title: "Memory %" },
          { key: "disk", title: "Disk GB" },
        ],
        rows: [
          { service: "api-gateway", cpu: 68, memory: 72, disk: 45 },
          { service: "auth-service", cpu: 52, memory: 58, disk: 22 },
          { service: "telemetry-collector", cpu: 48, memory: 65, disk: 120 },
          { service: "web-dashboard", cpu: 35, memory: 42, disk: 15 },
          { service: "background-worker", cpu: 28, memory: 55, disk: 38 },
        ],
      },
    ],
  };
}

/**
 * Generate reliability section data
 */
function generateReliabilitySection(
  periodStart: string,
  periodEnd: string,
): ReportSectionData {
  const start = new Date(periodStart).getTime();
  return {
    type: "reliability",
    title: "System Reliability",
    metrics: [
      { label: "Uptime", value: 99.97, unit: "%", trend: 0.02, status: "good" },
      {
        label: "Error Rate",
        value: 0.12,
        unit: "%",
        trend: -0.05,
        status: "good",
      },
      {
        label: "P99 Latency",
        value: 245,
        unit: "ms",
        trend: -12,
        status: "good",
      },
      {
        label: "SLA Compliance",
        value: 99.95,
        unit: "%",
        trend: 0.01,
        status: "good",
      },
    ],
    charts: [
      {
        title: "Uptime Percentage",
        type: "gauge",
        series: [{ name: "Uptime", data: [[now, 99.97]] }],
      },
      {
        title: "Error Rate Over Time",
        type: "timeseries",
        series: [
          {
            name: "Error %",
            data: generateTimeSeries(24, 0.12, 0.08, start, hour),
          },
        ],
      },
      {
        title: "P99 Latency",
        type: "timeseries",
        series: [
          {
            name: "P99 ms",
            data: generateTimeSeries(24, 245, 80, start, hour),
          },
        ],
      },
    ],
  };
}

/**
 * Generate alerting section data
 */
function generateAlertingSection(
  periodStart: string,
  periodEnd: string,
): ReportSectionData {
  const start = new Date(periodStart).getTime();
  return {
    type: "alerting",
    title: "Alert Analysis",
    metrics: [
      {
        label: "Total Alerts",
        value: 47,
        unit: "alerts",
        trend: -8,
        status: "good",
      },
      {
        label: "Critical Alerts",
        value: 3,
        unit: "alerts",
        trend: -2,
        status: "warning",
      },
      { label: "MTTR", value: 14, unit: "min", trend: -3, status: "good" },
      {
        label: "Resolution Rate",
        value: 94,
        unit: "%",
        trend: 2,
        status: "good",
      },
    ],
    charts: [
      {
        title: "Alerts by Severity",
        type: "bar",
        series: [
          { name: "Critical", data: [[1, 3]] },
          { name: "Warning", data: [[2, 18]] },
          { name: "Info", data: [[3, 26]] },
        ],
      },
      {
        title: "Alert Volume Over Time",
        type: "timeseries",
        series: [
          { name: "Alerts", data: generateTimeSeries(24, 2, 1.5, start, hour) },
        ],
      },
    ],
    tables: [
      {
        title: "Top Alert Sources",
        columns: [
          { key: "source", title: "Source" },
          { key: "count", title: "Count" },
          { key: "avgMttr", title: "Avg MTTR (min)" },
        ],
        rows: [
          { source: "CPU High Usage", count: 12, avgMttr: 8 },
          { source: "Memory Threshold", count: 9, avgMttr: 11 },
          { source: "Disk Space Low", count: 8, avgMttr: 22 },
          { source: "HTTP 5xx Errors", count: 7, avgMttr: 15 },
          { source: "Connection Timeout", count: 6, avgMttr: 10 },
        ],
      },
    ],
  };
}

/**
 * Generate uptime section data
 */
function generateUptimeSection(
  periodStart: string,
  periodEnd: string,
): ReportSectionData {
  const start = new Date(periodStart).getTime();
  return {
    type: "uptime",
    title: "Uptime Monitoring",
    metrics: [
      {
        label: "Overall Uptime",
        value: 99.94,
        unit: "%",
        trend: 0.01,
        status: "good",
      },
      {
        label: "Monitors Up",
        value: 48,
        unit: "monitors",
        trend: 2,
        status: "good",
      },
      {
        label: "Monitors Down",
        value: 1,
        unit: "monitors",
        trend: -1,
        status: "warning",
      },
      {
        label: "Avg Response Time",
        value: 182,
        unit: "ms",
        trend: -8,
        status: "good",
      },
    ],
    charts: [
      {
        title: "Uptime Percentage Over Time",
        type: "timeseries",
        series: [
          {
            name: "Uptime %",
            data: generateTimeSeries(30, 99.94, 0.1, start, day),
          },
        ],
      },
      {
        title: "Response Time Trend",
        type: "timeseries",
        series: [
          {
            name: "Avg ms",
            data: generateTimeSeries(30, 182, 40, start, day),
          },
        ],
      },
    ],
    tables: [
      {
        title: "Monitor Status Summary",
        columns: [
          { key: "monitor", title: "Monitor" },
          { key: "uptime", title: "Uptime %" },
          { key: "avgResponse", title: "Avg Response (ms)" },
          { key: "incidents", title: "Incidents" },
          { key: "status", title: "Status" },
        ],
        rows: [
          {
            monitor: "api-gateway.telemetryflow.id",
            uptime: 99.98,
            avgResponse: 145,
            incidents: 0,
            status: "UP",
          },
          {
            monitor: "dashboard.telemetryflow.id",
            uptime: 99.95,
            avgResponse: 210,
            incidents: 1,
            status: "UP",
          },
          {
            monitor: "collector.telemetryflow.id",
            uptime: 99.91,
            avgResponse: 165,
            incidents: 2,
            status: "UP",
          },
          {
            monitor: "auth.telemetryflow.id",
            uptime: 100.0,
            avgResponse: 98,
            incidents: 0,
            status: "UP",
          },
          {
            monitor: "metrics.telemetryflow.id",
            uptime: 98.72,
            avgResponse: 320,
            incidents: 3,
            status: "DEGRADED",
          },
        ],
      },
    ],
  };
}

/**
 * Generate user management section data
 */
function generateUserManagementSection(
  periodStart: string,
  periodEnd: string,
): ReportSectionData {
  const start = new Date(periodStart).getTime();
  return {
    type: "user_management",
    title: "User Activity",
    metrics: [
      {
        label: "Active Users",
        value: 128,
        unit: "users",
        trend: 5,
        status: "good",
      },
      {
        label: "New This Period",
        value: 12,
        unit: "users",
        trend: 3,
        status: "good",
      },
      {
        label: "Daily Active Users",
        value: 89,
        unit: "users",
        trend: 7,
        status: "good",
      },
      {
        label: "Login Success Rate",
        value: 99.2,
        unit: "%",
        trend: 0.1,
        status: "good",
      },
    ],
    charts: [
      {
        title: "Daily Active Users",
        type: "timeseries",
        series: [
          { name: "DAU", data: generateTimeSeries(7, 89, 15, start, day) },
        ],
      },
      {
        title: "Login Activity",
        type: "bar",
        series: [
          { name: "Successful", data: [[1, 1245]] },
          { name: "Failed", data: [[2, 10]] },
        ],
      },
    ],
    tables: [
      {
        title: "Most Active Users",
        columns: [
          { key: "user", title: "User" },
          { key: "sessions", title: "Sessions" },
          { key: "actions", title: "Actions" },
          { key: "lastActive", title: "Last Active" },
        ],
        rows: [
          {
            user: "admin@telemetryflow.id",
            sessions: 45,
            actions: 312,
            lastActive: "2 min ago",
          },
          {
            user: "developer@telemetryflow.id",
            sessions: 38,
            actions: 256,
            lastActive: "15 min ago",
          },
          {
            user: "sre@telemetryflow.id",
            sessions: 32,
            actions: 198,
            lastActive: "1 hour ago",
          },
          {
            user: "viewer@telemetryflow.id",
            sessions: 22,
            actions: 87,
            lastActive: "3 hours ago",
          },
        ],
      },
    ],
  };
}

/**
 * Build report result sections based on section config
 */
function buildMockResult(
  sections: ReportSectionConfig[],
  periodStart: string,
  periodEnd: string,
): ReportResult {
  const sectionData: ReportSectionData[] = [];

  for (const section of sections) {
    if (!section.enabled) continue;

    switch (section.type) {
      case "utilization":
        sectionData.push(generateUtilizationSection(periodStart, periodEnd));
        break;
      case "reliability":
        sectionData.push(generateReliabilitySection(periodStart, periodEnd));
        break;
      case "alerting":
        sectionData.push(generateAlertingSection(periodStart, periodEnd));
        break;
      case "uptime":
        sectionData.push(generateUptimeSection(periodStart, periodEnd));
        break;
      case "user_management":
        sectionData.push(generateUserManagementSection(periodStart, periodEnd));
        break;
    }
  }

  return {
    sections: sectionData,
    generatedAt: new Date().toISOString(),
    periodStart,
    periodEnd,
  };
}

/**
 * Build a summary based on report type
 */
function buildMockSummary(type: ReportType): ReportSummary {
  switch (type) {
    case "utilization":
      return {
        totalMetrics: 4,
        highlightValue: 42,
        highlightLabel: "CPU Average",
        highlightUnit: "%",
        status: "good",
      };
    case "reliability":
      return {
        totalMetrics: 4,
        highlightValue: 99.97,
        highlightLabel: "Uptime",
        highlightUnit: "%",
        status: "good",
      };
    case "alerting":
      return {
        totalMetrics: 4,
        highlightValue: 47,
        highlightLabel: "Total Alerts",
        highlightUnit: "alerts",
        status: "warning",
      };
    case "uptime":
      return {
        totalMetrics: 4,
        highlightValue: 99.94,
        highlightLabel: "Overall Uptime",
        highlightUnit: "%",
        status: "good",
      };
    case "user_management":
      return {
        totalMetrics: 4,
        highlightValue: 128,
        highlightLabel: "Active Users",
        highlightUnit: "users",
        status: "good",
      };
    case "comprehensive":
      return {
        totalMetrics: 16,
        highlightValue: 99.97,
        highlightLabel: "System Uptime",
        highlightUnit: "%",
        status: "good",
      };
    case "observability":
      return {
        totalMetrics: 8,
        highlightValue: 99.5,
        highlightLabel: "Signal Coverage",
        highlightUnit: "%",
        status: "good",
      };
    case "executive":
      return {
        totalMetrics: 8,
        highlightValue: 99.9,
        highlightLabel: "Overall Health",
        highlightUnit: "%",
        status: "good",
      };
  }
}

// ==================== MOCK DEFINITIONS ====================

const MOCK_DEFINITIONS: ReportDefinition[] = [
  {
    id: "rpt-def-daily-system-summary",
    organizationId: "org-devopscorner",
    workspaceId: null,
    name: "Daily System Summary",
    description:
      "Automated daily summary of system utilization and reliability metrics across all monitored services.",
    type: "comprehensive",
    sections: [
      { type: "utilization", enabled: true, title: "Resource Utilization" },
      { type: "reliability", enabled: true, title: "System Reliability" },
    ],
    schedule: "daily",
    scheduleConfig: { hour: 6, timezone: "Asia/Jakarta" },
    format: "pdf",
    recipients: ["ops-team@telemetryflow.id", "sre@telemetryflow.id"],
    notificationChannelIds: [],
    filters: {},
    enabled: true,
    createdBy: "user-admin",
    createdAt: now - 60 * day,
    updatedAt: now - 2 * day,
  },
  {
    id: "rpt-def-daily-alert-digest",
    organizationId: "org-devopscorner",
    workspaceId: null,
    name: "Daily Alert Digest",
    description:
      "Daily digest of all alerts fired, resolved, and ongoing with MTTR analysis.",
    type: "alerting",
    sections: [{ type: "alerting", enabled: true, title: "Alert Analysis" }],
    schedule: "daily",
    scheduleConfig: { hour: 8, timezone: "Asia/Jakarta" },
    format: "pdf",
    recipients: ["ops-team@telemetryflow.id"],
    notificationChannelIds: [],
    filters: {},
    enabled: true,
    createdBy: "user-admin",
    createdAt: now - 55 * day,
    updatedAt: now - 3 * day,
  },
  {
    id: "rpt-def-weekly-performance",
    organizationId: "org-devopscorner",
    workspaceId: null,
    name: "Weekly Performance Report",
    description:
      "Comprehensive weekly performance review including utilization trends, reliability metrics, and alert patterns.",
    type: "comprehensive",
    sections: [
      { type: "utilization", enabled: true, title: "Resource Utilization" },
      { type: "reliability", enabled: true, title: "System Reliability" },
      { type: "alerting", enabled: true, title: "Alert Analysis" },
    ],
    schedule: "weekly",
    scheduleConfig: { dayOfWeek: 1, hour: 7, timezone: "Asia/Jakarta" },
    format: "pdf",
    recipients: ["ops-team@telemetryflow.id", "cto@telemetryflow.id"],
    notificationChannelIds: [],
    filters: {},
    enabled: true,
    createdBy: "user-admin",
    createdAt: now - 45 * day,
    updatedAt: now - 1 * day,
  },
  {
    id: "rpt-def-weekly-user-activity",
    organizationId: "org-devopscorner",
    workspaceId: null,
    name: "Weekly User Activity",
    description:
      "Weekly report on user activity, login patterns, and access metrics.",
    type: "user_management",
    sections: [
      { type: "user_management", enabled: true, title: "User Activity" },
    ],
    schedule: "weekly",
    scheduleConfig: { dayOfWeek: 1, hour: 9, timezone: "Asia/Jakarta" },
    format: "pdf",
    recipients: ["admin@telemetryflow.id", "security@telemetryflow.id"],
    notificationChannelIds: [],
    filters: {},
    enabled: true,
    createdBy: "user-admin",
    createdAt: now - 40 * day,
    updatedAt: now - 5 * day,
  },
  {
    id: "rpt-def-monthly-executive",
    organizationId: "org-devopscorner",
    workspaceId: null,
    name: "Monthly Executive Summary",
    description:
      "Executive-level monthly summary covering all operational domains with trends and key insights.",
    type: "comprehensive",
    sections: [
      { type: "utilization", enabled: true, title: "Resource Utilization" },
      { type: "reliability", enabled: true, title: "System Reliability" },
      { type: "alerting", enabled: true, title: "Alert Analysis" },
      { type: "user_management", enabled: true, title: "User Activity" },
    ],
    schedule: "monthly",
    scheduleConfig: { dayOfMonth: 1, hour: 8, timezone: "Asia/Jakarta" },
    format: "pdf",
    recipients: [
      "cto@telemetryflow.id",
      "vp-eng@telemetryflow.id",
      "ops-team@telemetryflow.id",
    ],
    notificationChannelIds: [],
    filters: {},
    enabled: true,
    createdBy: "user-admin",
    createdAt: now - 90 * day,
    updatedAt: now - 7 * day,
  },
  {
    id: "rpt-def-monthly-sla",
    organizationId: "org-devopscorner",
    workspaceId: null,
    name: "Monthly SLA Report",
    description:
      "Monthly SLA compliance report for customer-facing services with uptime and latency breakdowns.",
    type: "reliability",
    sections: [{ type: "reliability", enabled: true, title: "SLA Compliance" }],
    schedule: "monthly",
    scheduleConfig: { dayOfMonth: 1, hour: 6, timezone: "Asia/Jakarta" },
    format: "pdf",
    recipients: ["cto@telemetryflow.id", "support@telemetryflow.id"],
    notificationChannelIds: [],
    filters: {},
    enabled: true,
    createdBy: "user-admin",
    createdAt: now - 80 * day,
    updatedAt: now - 10 * day,
  },
];

// ==================== MOCK EXECUTIONS ====================

function generateMockExecutions(): ReportExecution[] {
  const executions: ReportExecution[] = [];

  // 2 executions per definition (12 total), mix of statuses
  const statusPatterns: Array<{ status: ReportStatus; offset: number }[]> = [
    // Daily System Summary - both completed
    [
      { status: "completed", offset: 1 * day },
      { status: "completed", offset: 2 * day },
    ],
    // Daily Alert Digest - one completed, one pending
    [
      { status: "completed", offset: 1 * day },
      { status: "pending", offset: 0 },
    ],
    // Weekly Performance - both completed
    [
      { status: "completed", offset: 7 * day },
      { status: "completed", offset: 14 * day },
    ],
    // Weekly User Activity - one completed, one failed
    [
      { status: "completed", offset: 7 * day },
      { status: "failed", offset: 14 * day },
    ],
    // Monthly Executive - one completed, one running
    [
      { status: "completed", offset: 30 * day },
      { status: "running", offset: 0 },
    ],
    // Monthly SLA - both completed
    [
      { status: "completed", offset: 30 * day },
      { status: "completed", offset: 60 * day },
    ],
  ];

  MOCK_DEFINITIONS.forEach((def, defIndex) => {
    const patterns = statusPatterns[defIndex];

    patterns.forEach((pattern, execIndex) => {
      const createdAt = now - pattern.offset;
      const periodEnd = new Date(createdAt).toISOString();
      const periodDuration =
        def.schedule === "daily"
          ? 1 * day
          : def.schedule === "weekly"
            ? 7 * day
            : 30 * day;
      const periodStart = new Date(createdAt - periodDuration).toISOString();

      const isCompleted = pattern.status === "completed";
      const isFailed = pattern.status === "failed";

      const execution: ReportExecution = {
        id: `rpt-exec-${def.id}-${execIndex + 1}`,
        reportDefinitionId: def.id,
        reportName: def.name,
        organizationId: def.organizationId,
        status: pattern.status,
        periodStart,
        periodEnd,
        result: isCompleted
          ? buildMockResult(def.sections, periodStart, periodEnd)
          : null,
        summary: isCompleted ? buildMockSummary(def.type) : null,
        error: isFailed
          ? "Data source connection timeout after 30s. Failed to query metrics backend."
          : null,
        executionTimeMs: isCompleted
          ? Math.floor(Math.random() * 5000) + 2000
          : isFailed
            ? Math.floor(Math.random() * 30000) + 25000
            : null,
        triggeredBy: pattern.offset === 0 ? "manual" : "scheduler",
        triggeredByUser: pattern.offset === 0 ? "user-admin" : null,
        createdAt,
      };

      executions.push(execution);
    });
  });

  // Sort by createdAt descending
  return executions.sort((a, b) => b.createdAt - a.createdAt);
}

/**
 * Generate mock report statistics
 */
function generateMockStats(): ReportStats {
  return {
    totalDefinitions: MOCK_DEFINITIONS.length,
    activeSchedules: MOCK_DEFINITIONS.filter((d) => d.enabled).length,
    last24hExecutions: 4,
    failedRate: 8.3,
  };
}

// ==================== API CLIENT ====================

export const reportsApi = {
  /**
   * List report definitions
   */
  async listDefinitions(): Promise<ReportDefinition[]> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      return [...MOCK_DEFINITIONS];
    }

    // iamClient base URL already includes /api/v2; backend returns { data: [], total: N }
    const response = await iamClient.get<{
      data: ReportDefinitionResponse[];
      total: number;
    }>(REPORT_ENDPOINTS.DEFINITIONS);
    return response.data.map(transformReportDefinition);
  },

  /**
   * Get a single report definition by ID
   */
  async getDefinition(id: string): Promise<ReportDefinition> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      const def = MOCK_DEFINITIONS.find((d) => d.id === id);
      return def || { ...MOCK_DEFINITIONS[0], id };
    }

    // iamClient returns T directly
    const response = await iamClient.get<ReportDefinitionResponse>(
      REPORT_ENDPOINTS.DEFINITION(id),
    );
    return transformReportDefinition(response);
  },

  /**
   * Create a new report definition
   */
  async createDefinition(
    data: CreateReportDefinitionRequest,
  ): Promise<ReportDefinition> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      const created = Date.now();

      return {
        id: `rpt-def-${created}`,
        organizationId: "org-devopscorner",
        workspaceId: null,
        name: data.name,
        description: data.description || null,
        type: data.type,
        sections: data.sections,
        schedule: data.schedule,
        scheduleConfig: data.scheduleConfig,
        format: data.format || "pdf",
        recipients: data.recipients || [],
        notificationChannelIds: data.notificationChannelIds || [],
        filters: data.filters || {},
        enabled: data.enabled ?? true,
        createdBy: "user-current",
        createdAt: created,
        updatedAt: created,
      };
    }

    // Backend accepts camelCase via NestJS class-validator
    const response = await iamClient.post<ReportDefinitionResponse>(
      REPORT_ENDPOINTS.DEFINITIONS,
      {
        name: data.name,
        description: data.description,
        type: data.type,
        sections: data.sections,
        schedule: data.schedule,
        scheduleConfig: {
          dayOfWeek: data.scheduleConfig.dayOfWeek,
          dayOfMonth: data.scheduleConfig.dayOfMonth,
          hour: data.scheduleConfig.hour,
          timezone: data.scheduleConfig.timezone,
        },
        format: data.format,
        recipients: data.recipients,
        notificationChannelIds: data.notificationChannelIds,
        filters: data.filters,
        enabled: data.enabled,
      },
    );

    return transformReportDefinition(response);
  },

  /**
   * Update a report definition
   */
  async updateDefinition(
    id: string,
    data: UpdateReportDefinitionRequest,
  ): Promise<ReportDefinition> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      const existing =
        MOCK_DEFINITIONS.find((d) => d.id === id) || MOCK_DEFINITIONS[0];

      return {
        ...existing,
        id,
        name: data.name || existing.name,
        description:
          data.description !== undefined
            ? data.description || null
            : existing.description,
        sections: data.sections || existing.sections,
        schedule: data.schedule || existing.schedule,
        scheduleConfig: data.scheduleConfig || existing.scheduleConfig,
        format: data.format || existing.format,
        recipients: data.recipients || existing.recipients,
        notificationChannelIds: data.notificationChannelIds ?? existing.notificationChannelIds,
        filters: data.filters || existing.filters,
        enabled: data.enabled ?? existing.enabled,
        updatedAt: Date.now(),
      };
    }

    const payload: Record<string, unknown> = {};
    if (data.name !== undefined) payload.name = data.name;
    if (data.description !== undefined) payload.description = data.description;
    if (data.sections !== undefined) payload.sections = data.sections;
    if (data.schedule !== undefined) payload.schedule = data.schedule;
    if (data.scheduleConfig !== undefined) {
      payload.scheduleConfig = {
        dayOfWeek: data.scheduleConfig.dayOfWeek,
        dayOfMonth: data.scheduleConfig.dayOfMonth,
        hour: data.scheduleConfig.hour,
        timezone: data.scheduleConfig.timezone,
      };
    }
    if (data.format !== undefined) payload.format = data.format;
    if (data.recipients !== undefined) payload.recipients = data.recipients;
    if (data.notificationChannelIds !== undefined) payload.notificationChannelIds = data.notificationChannelIds;
    if (data.filters !== undefined) payload.filters = data.filters;
    if (data.enabled !== undefined) payload.enabled = data.enabled;

    const response = await iamClient.patch<ReportDefinitionResponse>(
      REPORT_ENDPOINTS.DEFINITION(id),
      payload,
    );

    return transformReportDefinition(response);
  },

  /**
   * Delete a report definition
   */
  async deleteDefinition(id: string): Promise<void> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      return;
    }

    await iamClient.delete(REPORT_ENDPOINTS.DEFINITION(id));
  },

  /**
   * Generate (trigger) a report manually - returns 202 Accepted
   */
  async generateReport(id: string): Promise<ReportExecution> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      const def =
        MOCK_DEFINITIONS.find((d) => d.id === id) || MOCK_DEFINITIONS[0];
      const created = Date.now();
      const periodEnd = new Date(created).toISOString();
      const periodDuration =
        def.schedule === "daily"
          ? 1 * day
          : def.schedule === "weekly"
            ? 7 * day
            : 30 * day;
      const periodStart = new Date(created - periodDuration).toISOString();

      return {
        id: `rpt-exec-${created}`,
        reportDefinitionId: def.id,
        reportName: def.name,
        organizationId: def.organizationId,
        status: "pending",
        periodStart,
        periodEnd,
        result: null,
        summary: null,
        error: null,
        executionTimeMs: null,
        triggeredBy: "manual",
        triggeredByUser: "user-current",
        createdAt: created,
      };
    }

    const response = await iamClient.post<ReportExecutionResponse>(
      REPORT_ENDPOINTS.GENERATE(id),
    );

    return transformReportExecution(response);
  },

  /**
   * List report executions with optional filters
   */
  async listExecutions(
    query: ListExecutionsQuery = {},
  ): Promise<ReportExecution[]> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 300));

      let executions = generateMockExecutions();

      if (query.reportDefinitionId) {
        executions = executions.filter(
          (e) => e.reportDefinitionId === query.reportDefinitionId,
        );
      }
      if (query.status) {
        executions = executions.filter((e) => e.status === query.status);
      }

      const page = query.page || 1;
      const pageSize = query.pageSize || 20;
      const start = (page - 1) * pageSize;
      return executions.slice(start, start + pageSize);
    }

    // Backend returns { data: [...], total: N }
    const response = await iamClient.get<{
      data: ReportExecutionResponse[];
      total: number;
    }>(REPORT_ENDPOINTS.EXECUTIONS, {
      params: {
        definitionId: query.reportDefinitionId,
        status: query.status,
        page: query.page,
        pageSize: query.pageSize,
      },
    });

    return response.data.map(transformReportExecution);
  },

  /**
   * Get a single report execution by ID
   */
  async getExecution(id: string): Promise<ReportExecution> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      const executions = generateMockExecutions();
      const exec = executions.find((e) => e.id === id);
      return exec || { ...executions[0], id };
    }

    const response = await iamClient.get<ReportExecutionResponse>(
      REPORT_ENDPOINTS.EXECUTION(id),
    );

    return transformReportExecution(response);
  },

  /**
   * Delete a report execution
   */
  async deleteExecution(id: string): Promise<void> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      return;
    }

    await iamClient.delete(REPORT_ENDPOINTS.EXECUTION(id));
  },

  /**
   * Get report statistics
   */
  async getStats(): Promise<ReportStats> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      return generateMockStats();
    }

    // Backend returns ReportStats { totalDefinitions, activeSchedules, last24hExecutions, failedRate }
    return iamClient.get<ReportStats>(REPORT_ENDPOINTS.STATS);
  },

  /**
   * Send email for a report definition (triggers re-generation + email dispatch)
   */
  async sendEmail(id: string): Promise<{ ok: boolean; message: string; executionId?: string }> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 600));
      return { ok: true, message: 'Email dispatched (mock)' };
    }
    return iamClient.post<{ ok: boolean; message: string; executionId?: string }>(
      REPORT_ENDPOINTS.SEND_EMAIL(id),
    );
  },

  /**
   * Test SMTP connection and optionally send a test email
   */
  async testSmtp(email?: string): Promise<{ ok: boolean; connected?: boolean; message: string; messageId?: string }> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      return { ok: true, connected: true, message: 'SMTP test (mock) — no actual email sent.' };
    }
    return iamClient.post<{ ok: boolean; connected?: boolean; message: string; messageId?: string }>(
      REPORT_ENDPOINTS.TEST_SMTP,
      { email },
    );
  },
};

export default reportsApi;
