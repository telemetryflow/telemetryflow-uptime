/**
 * Dashboard store
 */

import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { v4 as uuidv4 } from "uuid";
import type {
  Dashboard,
  Widget,
  DashboardTemplate,
  DashboardVariable,
} from "@/types";
import { parseDashboardJson } from "@/utils/dashboard-io";

const STORAGE_KEY = "tfo-viz-dashboards";

export const useDashboardStore = defineStore("dashboard", () => {
  // State
  const dashboards = ref<Dashboard[]>([]);
  const currentDashboard = ref<Dashboard | null>(null);
  const editMode = ref(false);
  const selectedWidget = ref<Widget | null>(null);
  const loading = ref(false);

  // Getters
  const hasDashboards = computed(() => dashboards.value.length > 0);

  const sortedDashboards = computed(() => {
    return [...dashboards.value].sort((a, b) => b.updatedAt - a.updatedAt);
  });

  const currentWidgets = computed(() => {
    return currentDashboard.value?.widgets || [];
  });

  // Actions
  function loadDashboards() {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) return;
      const parsed: unknown = JSON.parse(saved);
      if (!Array.isArray(parsed)) {
        // Tampered/corrupt payload (not an array) — drop it rather than cast.
        localStorage.removeItem(STORAGE_KEY);
        return;
      }
      // localStorage is same-origin-writable (other XSS, a browser extension,
      // or manual devtools edits), so re-validate every persisted dashboard
      // through the same strict schema used for JSON import before it enters
      // the reactive store. Keep the original object — it carries id/timestamps
      // the import validator strips. Entries that fail validation are dropped.
      dashboards.value = parsed.filter(
        (d) => parseDashboardJson(JSON.stringify(d)).ok,
      ) as Dashboard[];
    } catch {
      // Unparseable storage — clear it instead of partially applying.
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        /* storage unavailable — nothing to recover */
      }
    }
  }

  function saveDashboards() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(dashboards.value));
    } catch {
      /* storage quota exceeded or unavailable — non-fatal, skip persistence */
    }
  }

  function createDashboard(title: string, description?: string): Dashboard {
    const dashboard: Dashboard = {
      id: uuidv4(),
      title,
      description,
      tags: [],
      widgets: [],
      variables: [],
      timeRange: {
        from: "now-1h",
        to: "now",
      },
      refreshInterval: 30000,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    dashboards.value.push(dashboard);
    saveDashboards();
    return dashboard;
  }

  function createFromTemplate(template: DashboardTemplate): Dashboard {
    const dashboard: Dashboard = {
      ...template.dashboard,
      id: uuidv4(),
      title: `${template.name} Copy`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    dashboards.value.push(dashboard);
    saveDashboards();
    return dashboard;
  }

  function updateDashboard(id: string, updates: Partial<Dashboard>) {
    const index = dashboards.value.findIndex((d) => d.id === id);
    if (index !== -1) {
      dashboards.value[index] = {
        ...dashboards.value[index],
        ...updates,
        updatedAt: Date.now(),
      };
      saveDashboards();

      if (currentDashboard.value?.id === id) {
        currentDashboard.value = dashboards.value[index];
      }
    }
  }

  function deleteDashboard(id: string) {
    const index = dashboards.value.findIndex((d) => d.id === id);
    if (index !== -1) {
      dashboards.value.splice(index, 1);
      saveDashboards();

      if (currentDashboard.value?.id === id) {
        currentDashboard.value = null;
      }
    }
  }

  function duplicateDashboard(id: string): Dashboard | null {
    const original = dashboards.value.find((d) => d.id === id);
    if (!original) return null;

    const copy: Dashboard = {
      ...JSON.parse(JSON.stringify(original)),
      id: uuidv4(),
      title: `${original.title} Copy`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    dashboards.value.push(copy);
    saveDashboards();
    return copy;
  }

  /**
   * Create a NEW dashboard from a validated import payload. Fresh id +
   * timestamps + fresh widget ids so it never collides with the source.
   */
  function importDashboard(
    payload: Omit<Dashboard, "id" | "createdAt" | "updatedAt">,
  ): Dashboard {
    const dashboard: Dashboard = {
      ...payload,
      id: uuidv4(),
      widgets: payload.widgets.map((w) => ({ ...w, id: uuidv4() })),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    dashboards.value.push(dashboard);
    saveDashboards();
    return dashboard;
  }

  function selectDashboard(id: string) {
    currentDashboard.value = dashboards.value.find((d) => d.id === id) || null;
  }

  function addWidget(widget: Omit<Widget, "id">): Widget {
    if (!currentDashboard.value) {
      throw new Error("No dashboard selected");
    }

    const newWidget: Widget = {
      ...widget,
      id: uuidv4(),
    };

    currentDashboard.value.widgets.push(newWidget);
    updateDashboard(currentDashboard.value.id, {
      widgets: currentDashboard.value.widgets,
    });

    return newWidget;
  }

  function updateWidget(widgetId: string, updates: Partial<Widget>) {
    if (!currentDashboard.value) return;

    const index = currentDashboard.value.widgets.findIndex(
      (w) => w.id === widgetId,
    );
    if (index !== -1) {
      currentDashboard.value.widgets[index] = {
        ...currentDashboard.value.widgets[index],
        ...updates,
      };
      updateDashboard(currentDashboard.value.id, {
        widgets: currentDashboard.value.widgets,
      });
    }
  }

  function removeWidget(widgetId: string) {
    if (!currentDashboard.value) return;

    currentDashboard.value.widgets = currentDashboard.value.widgets.filter(
      (w) => w.id !== widgetId,
    );
    updateDashboard(currentDashboard.value.id, {
      widgets: currentDashboard.value.widgets,
    });

    if (selectedWidget.value?.id === widgetId) {
      selectedWidget.value = null;
    }
  }

  function moveWidget(widgetId: string, x: number, y: number) {
    if (!currentDashboard.value) return;

    const widget = currentDashboard.value.widgets.find(
      (w) => w.id === widgetId,
    );
    if (widget) {
      widget.position.x = x;
      widget.position.y = y;
      updateDashboard(currentDashboard.value.id, {
        widgets: currentDashboard.value.widgets,
      });
    }
  }

  function resizeWidget(widgetId: string, w: number, h: number) {
    if (!currentDashboard.value) return;

    const widget = currentDashboard.value.widgets.find(
      (wg) => wg.id === widgetId,
    );
    if (widget) {
      widget.position.w = w;
      widget.position.h = h;
      updateDashboard(currentDashboard.value.id, {
        widgets: currentDashboard.value.widgets,
      });
    }
  }

  function selectWidget(widget: Widget | null) {
    selectedWidget.value = widget;
  }

  function addVariable(variable: Omit<DashboardVariable, "current">) {
    if (!currentDashboard.value) return;

    const newVar: DashboardVariable = {
      ...variable,
      current: variable.options?.[0] || "",
    };

    currentDashboard.value.variables.push(newVar);
    updateDashboard(currentDashboard.value.id, {
      variables: currentDashboard.value.variables,
    });
  }

  function updateVariable(name: string, value: string) {
    if (!currentDashboard.value) return;

    const variable = currentDashboard.value.variables.find(
      (v) => v.name === name,
    );
    if (variable) {
      variable.current = value;
    }
  }

  function removeVariable(name: string) {
    if (!currentDashboard.value) return;

    currentDashboard.value.variables = currentDashboard.value.variables.filter(
      (v) => v.name !== name,
    );
    updateDashboard(currentDashboard.value.id, {
      variables: currentDashboard.value.variables,
    });
  }

  function setEditMode(enabled: boolean) {
    editMode.value = enabled;
  }

  function clearCurrentDashboard() {
    currentDashboard.value = null;
    selectedWidget.value = null;
    editMode.value = false;
  }

  // Initialize demo dashboards if none exist
  function initializeDemoDashboards() {
    if (dashboards.value.length === 0) {
      // Create System Metrics Dashboard
      const systemDashboard: Dashboard = {
        id: uuidv4(),
        title: "System Metrics Overview",
        description:
          "Real-time system performance metrics and resource utilization",
        tags: ["demo", "system", "metrics"],
        widgets: [
          {
            id: uuidv4(),
            type: "timeseries",
            position: { x: 0, y: 0, w: 8, h: 2 },
            queries: [
              {
                type: "metric",
                query: "system.cpu.usage",
              },
            ],
            options: {
              title: "CPU Usage",
              unit: "%",
              legend: true,
            },
          },
          {
            id: uuidv4(),
            type: "timeseries",
            position: { x: 8, y: 0, w: 4, h: 2 },
            queries: [
              {
                type: "metric",
                query: "system.memory.usage",
              },
            ],
            options: {
              title: "Memory Usage",
              unit: "GB",
              legend: true,
            },
          },
          {
            id: uuidv4(),
            type: "stat",
            position: { x: 0, y: 2, w: 3, h: 1 },
            queries: [
              {
                type: "metric",
                query: "http.server.requests",
              },
            ],
            options: {
              title: "Total Requests",
              unit: "",
            },
          },
          {
            id: uuidv4(),
            type: "stat",
            position: { x: 3, y: 2, w: 3, h: 1 },
            queries: [
              {
                type: "trace",
                query: "error_rate",
              },
            ],
            options: {
              title: "Error Rate",
              unit: "%",
            },
          },
          {
            id: uuidv4(),
            type: "gauge",
            position: { x: 6, y: 2, w: 3, h: 1 },
            queries: [
              {
                type: "metric",
                query: "system.disk.usage",
              },
            ],
            options: {
              title: "Disk Usage",
              unit: "%",
            },
          },
          {
            id: uuidv4(),
            type: "gauge",
            position: { x: 9, y: 2, w: 3, h: 1 },
            queries: [
              {
                type: "metric",
                query: "system.network.bytes_sent_rate",
              },
            ],
            options: {
              title: "Network Bandwidth",
              unit: "B/s",
            },
          },
        ],
        variables: [],
        timeRange: { from: "now-1h", to: "now" },
        refreshInterval: 30000,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      // Create Application Performance Dashboard
      const appDashboard: Dashboard = {
        id: uuidv4(),
        title: "Application Performance",
        description: "Monitor application latency, throughput, and error rates",
        tags: ["demo", "application", "performance"],
        widgets: [
          {
            id: uuidv4(),
            type: "timeseries",
            position: { x: 0, y: 0, w: 6, h: 2 },
            queries: [
              {
                type: "metric",
                query: "http.request.duration",
              },
            ],
            options: {
              title: "Request Latency (p50, p90, p99)",
              unit: "ms",
              legend: true,
            },
          },
          {
            id: uuidv4(),
            type: "bar",
            position: { x: 6, y: 0, w: 6, h: 2 },
            queries: [
              {
                type: "metric",
                query: "http.request.status",
              },
            ],
            options: {
              title: "HTTP Status Codes",
              unit: "",
            },
          },
          {
            id: uuidv4(),
            type: "stat",
            position: { x: 0, y: 2, w: 4, h: 1 },
            queries: [
              {
                type: "metric",
                query: "http.request.rate",
              },
            ],
            options: {
              title: "Requests per Second",
              unit: "req/s",
            },
          },
          {
            id: uuidv4(),
            type: "stat",
            position: { x: 4, y: 2, w: 4, h: 1 },
            queries: [
              {
                type: "metric",
                query: "http.response.time.avg",
              },
            ],
            options: {
              title: "Avg Response Time",
              unit: "ms",
            },
          },
          {
            id: uuidv4(),
            type: "stat",
            position: { x: 8, y: 2, w: 4, h: 1 },
            queries: [
              {
                type: "metric",
                query: "http.errors.4xx.5xx",
              },
            ],
            options: {
              title: "Error Count",
              unit: "",
            },
          },
        ],
        variables: [],
        timeRange: { from: "now-6h", to: "now" },
        refreshInterval: 15000,
        createdAt: Date.now() - 3600000,
        updatedAt: Date.now() - 3600000,
      };

      // Create Database Performance Dashboard
      const dbDashboard: Dashboard = {
        id: uuidv4(),
        title: "Database Performance",
        description:
          "Track database queries, connections, and performance metrics",
        tags: ["demo", "database", "performance"],
        widgets: [
          {
            id: uuidv4(),
            type: "timeseries",
            position: { x: 0, y: 0, w: 8, h: 2 },
            queries: [
              {
                type: "metric",
                query: "db.query.duration",
              },
            ],
            options: {
              title: "Query Execution Time",
              unit: "ms",
              legend: true,
            },
          },
          {
            id: uuidv4(),
            type: "gauge",
            position: { x: 8, y: 0, w: 4, h: 2 },
            queries: [
              {
                type: "metric",
                query: "db.connections.active",
              },
            ],
            options: {
              title: "Active Connections",
              unit: "",
            },
          },
          {
            id: uuidv4(),
            type: "stat",
            position: { x: 0, y: 2, w: 6, h: 1 },
            queries: [
              {
                type: "metric",
                query: "db.queries.total",
              },
            ],
            options: {
              title: "Total Queries",
              unit: "",
            },
          },
          {
            id: uuidv4(),
            type: "stat",
            position: { x: 6, y: 2, w: 6, h: 1 },
            queries: [
              {
                type: "metric",
                query: "db.slow.queries",
              },
            ],
            options: {
              title: "Slow Queries",
              unit: "",
            },
          },
        ],
        variables: [],
        timeRange: { from: "now-3h", to: "now" },
        refreshInterval: 60000,
        createdAt: Date.now() - 7200000,
        updatedAt: Date.now() - 7200000,
      };

      dashboards.value = [systemDashboard, appDashboard, dbDashboard];
      saveDashboards();
    }
  }

  // Initialize
  loadDashboards();
  initializeDemoDashboards();

  return {
    // State
    dashboards,
    currentDashboard,
    editMode,
    selectedWidget,
    loading,
    // Getters
    hasDashboards,
    sortedDashboards,
    currentWidgets,
    // Actions
    loadDashboards,
    saveDashboards,
    createDashboard,
    createFromTemplate,
    updateDashboard,
    deleteDashboard,
    duplicateDashboard,
    importDashboard,
    selectDashboard,
    addWidget,
    updateWidget,
    removeWidget,
    moveWidget,
    resizeWidget,
    selectWidget,
    addVariable,
    updateVariable,
    removeVariable,
    setEditMode,
    clearCurrentDashboard,
  };
});
