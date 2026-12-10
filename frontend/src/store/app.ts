/**
 * App store - global application state
 */

import { defineStore } from "pinia";
import { ref, computed } from "vue";
import type { CollectorConfig, CollectorStatus } from "@/types";
import { defaultCollectorConfig } from "@/config/collector";
import { collectorClient } from "@/api/collector";
import { config } from "@/config";

export const INTERVAL_OPTIONS = [
  { label: "5m", value: "5m" },
  { label: "15m", value: "15m" },
  { label: "30m", value: "30m" },
  { label: "1h", value: "1h" },
  { label: "3h", value: "3h" },
  { label: "6h", value: "6h" },
  { label: "12h", value: "12h" },
  { label: "24h", value: "24h" },
  { label: "7d", value: "7d" },
  { label: "14d", value: "14d" },
  { label: "30d", value: "30d" },
  { label: "90d", value: "90d" },
];

export const useAppStore = defineStore("app", () => {
  // State
  const theme = ref<"light" | "dark">("light");
  const sidebarCollapsed = ref(false);
  const sidebarHidden = ref(false);
  const collectorConfig = ref<CollectorConfig>({ ...defaultCollectorConfig });
  const collectorStatus = ref<CollectorStatus | null>(null);
  const isConnected = ref(false);
  const refreshInterval = ref(300000);
  const globalInterval = ref("15m");
  const globalTimeRange = ref({
    start: Date.now() - 900000, // 15 minutes ago
    end: Date.now(),
  });
  /** Selected timezone — "UTC", "browser", or IANA name (e.g., "Asia/Jakarta") */
  const selectedTimezone = ref<string>("UTC");

  // Getters
  const isDarkMode = computed(() => theme.value === "dark");

  /** Resolved IANA timezone for chart formatting (converts "browser" → actual tz) */
  const chartTimezone = computed(() => {
    if (selectedTimezone.value === "browser") {
      return Intl.DateTimeFormat().resolvedOptions().timeZone;
    }
    return selectedTimezone.value; // "UTC" or IANA like "Asia/Jakarta"
  });

  const timeRangeLabel = computed(() => {
    const diff = globalTimeRange.value.end - globalTimeRange.value.start;
    const tolerance = 5 * 60 * 1000; // 5 min tolerance — must match TopBar's currentTimeRangeLabel

    // Canonical preset labels — kept in sync with TopBar's timeRangeOptions so
    // every "Range" badge across the app shows the SAME label as the header picker.
    const presets = [
      { duration: 5 * 60 * 1000, label: "Last 5 minutes" },
      { duration: 15 * 60 * 1000, label: "Last 15 minutes" },
      { duration: 30 * 60 * 1000, label: "Last 30 minutes" },
      { duration: 60 * 60 * 1000, label: "Last 1 hour" },
      { duration: 3 * 60 * 60 * 1000, label: "Last 3 hours" },
      { duration: 6 * 60 * 60 * 1000, label: "Last 6 hours" },
      { duration: 12 * 60 * 60 * 1000, label: "Last 12 hours" },
      { duration: 24 * 60 * 60 * 1000, label: "Last 24 hours" },
      { duration: 2 * 24 * 60 * 60 * 1000, label: "Last 2 days" },
      { duration: 7 * 24 * 60 * 60 * 1000, label: "Last 7 days" },
      { duration: 14 * 24 * 60 * 60 * 1000, label: "Last 14 days" },
      { duration: 30 * 24 * 60 * 60 * 1000, label: "Last 30 days" },
      { duration: 90 * 24 * 60 * 60 * 1000, label: "Last 90 days" },
    ];
    for (const p of presets) {
      if (Math.abs(diff - p.duration) < tolerance) return p.label;
    }

    // Custom range fallback — formatted absolute window (matches TopBar fallback).
    const startDate = new Date(globalTimeRange.value.start);
    const endDate = new Date(globalTimeRange.value.end);
    const fmt = (d: Date) => {
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const dd = String(d.getDate()).padStart(2, "0");
      const hh = String(d.getHours()).padStart(2, "0");
      const mi = String(d.getMinutes()).padStart(2, "0");
      return `${mm}/${dd} ${hh}:${mi}`;
    };
    return `${fmt(startDate)} - ${fmt(endDate)}`;
  });

  // Canonical refresh-interval label — single source of truth for every "Step"
  // badge. Values mirror TopBar's refreshIntervalOptions exactly.
  const REFRESH_INTERVAL_LABELS: Record<number, string> = {
    0: "Off",
    5000: "5s",
    10000: "10s",
    30000: "30s",
    60000: "1m",
    300000: "5m",
    900000: "15m",
  };
  const refreshIntervalLabel = computed(
    () =>
      REFRESH_INTERVAL_LABELS[refreshInterval.value] ??
      (refreshInterval.value > 0
        ? `${Math.round(refreshInterval.value / 1000)}s`
        : "Off"),
  );

  // Actions
  function toggleTheme() {
    theme.value = theme.value === "light" ? "dark" : "light";
    document.documentElement.classList.toggle("dark", theme.value === "dark");
    localStorage.setItem("tfo-viz-theme", theme.value);
  }

  function setTheme(newTheme: "light" | "dark") {
    theme.value = newTheme;
    document.documentElement.classList.toggle("dark", newTheme === "dark");
    localStorage.setItem("tfo-viz-theme", newTheme);
  }

  function toggleSidebar() {
    sidebarCollapsed.value = !sidebarCollapsed.value;
    localStorage.setItem(
      "tfo-viz-sidebar-collapsed",
      String(sidebarCollapsed.value),
    );
  }

  function toggleSidebarVisibility() {
    sidebarHidden.value = !sidebarHidden.value;
    localStorage.setItem("tfo-viz-sidebar-hidden", String(sidebarHidden.value));
  }

  function showSidebar() {
    sidebarHidden.value = false;
    localStorage.setItem("tfo-viz-sidebar-hidden", "false");
  }

  function hideSidebar() {
    sidebarHidden.value = true;
    localStorage.setItem("tfo-viz-sidebar-hidden", "true");
  }

  function setTimeRange(start: number, end: number) {
    // No-op guard: a new object identity here re-fires EVERY view/chart watcher
    // (a full refetch herd). Skip when the window is unchanged to avoid redundant
    // storms from duplicate bridge/caller updates on load.
    const cur = globalTimeRange.value;
    if (cur.start === start && cur.end === end) return;
    globalTimeRange.value = { start, end };
  }

  function setTimeRangePreset(preset: string) {
    const now = Date.now();
    const presets: Record<string, number> = {
      "5m": 5 * 60 * 1000,
      "10m": 10 * 60 * 1000,
      "15m": 15 * 60 * 1000,
      "30m": 30 * 60 * 1000,
      "45m": 45 * 60 * 1000,
      "1h": 60 * 60 * 1000,
      "3h": 3 * 60 * 60 * 1000,
      "6h": 6 * 60 * 60 * 1000,
      "12h": 12 * 60 * 60 * 1000,
      "24h": 24 * 60 * 60 * 1000,
      "2d": 2 * 24 * 60 * 60 * 1000,
      "7d": 7 * 24 * 60 * 60 * 1000,
      "14d": 14 * 24 * 60 * 60 * 1000,
      "30d": 30 * 24 * 60 * 60 * 1000,
      "90d": 90 * 24 * 60 * 60 * 1000,
    };

    if (presets[preset]) {
      globalInterval.value = preset;
      globalTimeRange.value = {
        start: now - presets[preset],
        end: now,
      };
    }
  }

  function setTimezone(tz: string) {
    selectedTimezone.value = tz;
  }

  function setRefreshInterval(interval: number) {
    if (refreshInterval.value === interval) return; // no-op guard
    refreshInterval.value = interval;
    localStorage.setItem("tfo-viz-refresh-interval", String(interval));
  }

  function updateCollectorConfig(config: Partial<CollectorConfig>) {
    collectorConfig.value = { ...collectorConfig.value, ...config };
    localStorage.setItem(
      "tfo-viz-collector",
      JSON.stringify(collectorConfig.value),
    );

    if (config.httpEndpoint && !import.meta.env.DEV) {
      collectorClient.setBaseURL(config.httpEndpoint);
    }
  }

  async function checkCollectorStatus() {
    // Skip real API call when mock mode is enabled
    if (config.useMock) {
      collectorStatus.value = {
        connected: true,
        collectorReachable: true,
        clickhouseAlive: true,
        dataFlowing: true,
        collectorVersion: "1.2.1",
        uptime: "1d 2h 35m 10s",
        snapshot: new Date(Date.now() - 2 * 60 * 60 * 1000 - 35 * 60 * 1000).toISOString(),
        metrics: { received: 1000, processed: 1000, errors: 0 },
        logs: { received: 5000, processed: 5000, errors: 0 },
        traces: { received: 500, processed: 500, errors: 0 },
      };
      isConnected.value = true;
      return;
    }

    try {
      const status = await collectorClient.getStatus();
      collectorStatus.value = status;
      isConnected.value = status.connected;
    } catch {
      isConnected.value = false;
      collectorStatus.value = null;
    }
  }

  function initializeFromStorage() {
    // Theme - default to light (light is the primary TFO theme; users can
    // switch to dark and their choice is persisted in localStorage).
    const savedTheme = localStorage.getItem("tfo-viz-theme") as
      | "light"
      | "dark"
      | null;
    if (savedTheme) {
      setTheme(savedTheme);
    } else {
      // Default to light theme
      setTheme("light");
    }

    // Sidebar collapsed state
    const savedSidebarCollapsed = localStorage.getItem(
      "tfo-viz-sidebar-collapsed",
    );
    if (savedSidebarCollapsed) {
      sidebarCollapsed.value = savedSidebarCollapsed === "true";
    }

    // Sidebar hidden state
    const savedSidebarHidden = localStorage.getItem("tfo-viz-sidebar-hidden");
    if (savedSidebarHidden) {
      sidebarHidden.value = savedSidebarHidden === "true";
    }

    // Collector config
    const savedConfig = localStorage.getItem("tfo-viz-collector");
    if (savedConfig) {
      try {
        collectorConfig.value = {
          ...defaultCollectorConfig,
          ...JSON.parse(savedConfig),
        };
      } catch {
        // Ignore parse errors
      }
    }

    // Timezone - default to UTC
    const savedTimezone = localStorage.getItem("tfo-viz-timezone");
    if (savedTimezone) {
      try {
        const tz = JSON.parse(savedTimezone);
        selectedTimezone.value = tz.value || "UTC";
      } catch {
        // Ignore parse errors
      }
    }

    // Refresh interval - default to 5m
    const savedInterval = localStorage.getItem("tfo-viz-refresh-interval");
    if (savedInterval) {
      refreshInterval.value = parseInt(savedInterval, 10) || 300000;
    }
  }

  return {
    // State
    theme,
    sidebarCollapsed,
    sidebarHidden,
    collectorConfig,
    collectorStatus,
    isConnected,
    refreshInterval,
    refreshIntervalLabel,
    globalInterval,
    globalTimeRange,
    selectedTimezone,
    // Getters
    isDarkMode,
    chartTimezone,
    timeRangeLabel,
    // Actions
    toggleTheme,
    setTheme,
    toggleSidebar,
    toggleSidebarVisibility,
    showSidebar,
    hideSidebar,
    setTimeRange,
    setTimeRangePreset,
    setTimezone,
    setRefreshInterval,
    updateCollectorConfig,
    checkCollectorStatus,
    initializeFromStorage,
  };
});
