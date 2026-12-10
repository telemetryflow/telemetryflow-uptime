/**
 * Logs store
 */

import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { logsApi } from "@/api/logs";
import { alertingApi } from "@/api/alerting";
import type { LogStatsResponse } from "@/api/logs";
import { config } from "@/config";
import {
  extractFieldsFromLogs,
  getFieldValueByPath,
  DEFAULT_SELECTED_FIELDS,
  parseTfqlToStructuredFilters,
} from "@/utils";
import { mockDataGenerator } from "@/services/mockDataGenerator";
import type {
  LogRecord,
  LogQuery,
  LogLevel,
  LogAggregation,
  LogsTabType,
  ParsedFilter,
  FieldMetadata,
  SavedSearch,
  LogPattern,
  ErrorAggregation,
  ServiceBreakdown,
  LogAlertRule,
  TriggeredAlert,
} from "@/types";

const MAX_STREAMING_LOGS = 5000;
const SAVED_SEARCHES_KEY = "tfo-viz-saved-searches";

/** Default fetch limit — min 1000, max based on environment (prod: 10000, others: 3000) */
export const LOGS_DEFAULT_LIMIT = Math.max(1000, Math.min(config.limitData, config.limitDataMax));

/** Display cap follows the GLOBAL data limit (TELEMETRYFLOW_LIMIT_DATA) so the
 *  table shows as many rows as were fetched — not an arbitrary 500. */
const MAX_DISPLAY_LOGS = LOGS_DEFAULT_LIMIT;

/** Pattern results — same environment-based limit */
export const LOGS_PATTERNS_LIMIT = Math.max(1000, Math.min(config.limitData, config.limitDataMax));

/** Recursively search object values for a substring — avoids JSON.stringify allocation */
function deepValueIncludes(obj: Record<string, any>, query: string): boolean {
  for (const val of Object.values(obj)) {
    if (val == null) continue;
    if (typeof val === "string") {
      if (val.toLowerCase().includes(query)) return true;
    } else if (typeof val === "object") {
      if (deepValueIncludes(val, query)) return true;
    } else {
      if (String(val).toLowerCase().includes(query)) return true;
    }
  }
  return false;
}

export const useLogsStore = defineStore("logs", () => {
  // State
  const logs = ref<LogRecord[]>([]);
  const streamingLogs = ref<LogRecord[]>([]);
  const services = ref<string[]>([]);
  const selectedServices = ref<string[]>([]);
  const selectedLevels = ref<LogLevel[]>([]);
  const sources = ref<string[]>([]);
  const selectedSources = ref<string[]>([]);
  const searchQuery = ref("");
  const volumeData = ref<LogAggregation[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);
  const total = ref(0);
  const hasMore = ref(false);
  const isStreaming = ref(false);
  const selectedLog = ref<LogRecord | null>(null);

  // Stats state
  const stats = ref<LogStatsResponse>({
    totalLogs: 0,
    errorCount: 0,
    warnCount: 0,
    serviceCount: 0,
    avgRatePerMin: 0,
    byService: {},
    bySeverity: {},
  });

  // Previous-period stats for real trend comparison
  const previousStats = ref<LogStatsResponse>({
    totalLogs: 0,
    errorCount: 0,
    warnCount: 0,
    serviceCount: 0,
    avgRatePerMin: 0,
    byService: {},
    bySeverity: {},
  });

  // Stream state
  let streamInterval: number | null = null;
  let lastStreamTimestamp = 0;

  // AbortController for cancelling in-flight fetch requests
  let fetchController: AbortController | null = null;

  // Explorer State (Elasticsearch-like UI)
  const activeTab = ref<LogsTabType>("discover");
  const kqlQuery = ref("");
  /** Query dialect for the Discover query bar (tfql | promql | elasticsearch | kafka | nrql | datadog | splunk) */
  const selectedDialect = ref<string>("tfql");
  const parsedFilters = ref<ParsedFilter[]>([]);
  const availableFields = ref<FieldMetadata[]>([]);
  const selectedFields = ref<string[]>([...DEFAULT_SELECTED_FIELDS]);
  const expandedRows = ref<Set<string>>(new Set());
  const savedSearches = ref<SavedSearch[]>([]);
  const sidebarCollapsed = ref(false);

  // Analytics State
  const logPatterns = ref<LogPattern[]>([]);
  const totalLogCount = ref(0);
  const topErrors = ref<ErrorAggregation[]>([]);
  const serviceBreakdowns = ref<ServiceBreakdown[]>([]);

  // Alerts State
  const logAlertRules = ref<LogAlertRule[]>([]);
  const triggeredAlerts = ref<TriggeredAlert[]>([]);

  // Getters
  const filteredLogs = computed(() => {
    let filtered = logs.value;

    if (selectedServices.value.length > 0) {
      filtered = filtered.filter((log) =>
        selectedServices.value.includes(log.resource["service.name"] || ""),
      );
    }

    if (selectedSources.value.length > 0) {
      filtered = filtered.filter((log) =>
        selectedSources.value.includes(log.scopeName || ""),
      );
    }

    if (selectedLevels.value.length > 0) {
      filtered = filtered.filter((log) =>
        selectedLevels.value.includes(log.severityText),
      );
    }

    if (searchQuery.value) {
      const query = searchQuery.value.toLowerCase();
      filtered = filtered.filter(
        (log) =>
          log.body.toLowerCase().includes(query) ||
          deepValueIncludes(log.attributes, query) ||
          deepValueIncludes(log.resource, query),
      );
    }

    return filtered.slice(0, MAX_DISPLAY_LOGS);
  });

  const logsByLevel = computed(() => {
    const counts: Record<LogLevel, number> = {
      trace: 0,
      debug: 0,
      info: 0,
      warn: 0,
      error: 0,
      fatal: 0,
    };

    logs.value.forEach((log) => {
      if (counts[log.severityText] !== undefined) {
        counts[log.severityText]++;
      }
    });

    return counts;
  });

  /** Normalize a bySeverity map to known log levels */
  function normalizeBySeverity(
    bs: Record<string, number>,
  ): Record<LogLevel, number> | null {
    if (!bs || Object.keys(bs).length === 0) return null;
    const result: Record<LogLevel, number> = {
      trace: 0,
      debug: 0,
      info: 0,
      warn: 0,
      error: 0,
      fatal: 0,
    };
    for (const [key, count] of Object.entries(bs)) {
      const normalized = key.toLowerCase() as LogLevel;
      if (normalized in result) {
        result[normalized] += count;
      } else if (normalized === ("warning" as any)) {
        result.warn += count;
      } else {
        result.info += count; // Unknown → info fallback
      }
    }
    return result;
  }

  /** Per-severity counts from /stats endpoint (consistent with stats.totalLogs) */
  const normalizedBySeverity = computed(() =>
    normalizeBySeverity(stats.value.bySeverity),
  );

  /** Previous-period per-severity counts for trend comparison */
  const previousNormalizedBySeverity = computed(() =>
    normalizeBySeverity(previousStats.value.bySeverity),
  );

  const distributionByLevel = computed(() => {
    // Prefer stats.bySeverity (same source as stats.totalLogs) for consistency
    if (normalizedBySeverity.value) return normalizedBySeverity.value;

    // Fallback: sum from volume data
    const counts: Record<LogLevel, number> = {
      trace: 0,
      debug: 0,
      info: 0,
      warn: 0,
      error: 0,
      fatal: 0,
    };

    volumeData.value.forEach((bucket) => {
      if (bucket.byLevel) {
        counts.trace += bucket.byLevel.trace || 0;
        counts.debug += bucket.byLevel.debug || 0;
        counts.info += bucket.byLevel.info || 0;
        counts.warn += bucket.byLevel.warn || 0;
        counts.error += bucket.byLevel.error || 0;
        counts.fatal += bucket.byLevel.fatal || 0;
      }
    });

    return counts;
  });

  const totalLogs = computed(() => {
    // Prefer stats.totalLogs for consistency
    if (stats.value.totalLogs > 0) return stats.value.totalLogs;
    return Object.values(distributionByLevel.value).reduce(
      (sum, count) => sum + count,
      0,
    );
  });

  const errorCount = computed(
    () =>
      logs.value.filter(
        (log) => log.severityText === "error" || log.severityText === "fatal",
      ).length,
  );

  const recentLogs = computed(() => streamingLogs.value.slice(0, 100));

  // Field extraction from logs — cached to avoid O(n×m) recomputation on every access
  let _cachedFieldsLogsRef: LogRecord[] | null = null;
  let _cachedFieldsResult: FieldMetadata[] = [];
  const extractedFields = computed((): FieldMetadata[] => {
    const currentLogs = logs.value;
    if (currentLogs === _cachedFieldsLogsRef) return _cachedFieldsResult;
    _cachedFieldsLogsRef = currentLogs;
    _cachedFieldsResult = extractFieldsFromLogs(currentLogs);
    return _cachedFieldsResult;
  });

  // KQL filtered logs
  const kqlFilteredLogs = computed(() => {
    if (parsedFilters.value.length === 0) return filteredLogs.value;

    return filteredLogs.value.filter((log) => {
      return parsedFilters.value.every((filter) => {
        const value = getFieldValueByPath(log, filter.field);
        let matches = false;

        switch (filter.operator) {
          case ":":
            matches =
              String(value).toLowerCase() ===
              String(filter.value).toLowerCase();
            break;
          case ":*":
            matches = String(value)
              .toLowerCase()
              .includes(String(filter.value).toLowerCase());
            break;
          case ">":
            matches = Number(value) > Number(filter.value);
            break;
          case "<":
            matches = Number(value) < Number(filter.value);
            break;
          case ">=":
            matches = Number(value) >= Number(filter.value);
            break;
          case "<=":
            matches = Number(value) <= Number(filter.value);
            break;
          case "exists":
            matches = value !== undefined && value !== null;
            break;
        }

        return filter.negated ? !matches : matches;
      });
    });
  });

  // Actions
  function cancelInflightFetches() {
    if (fetchController) {
      fetchController.abort();
      fetchController = null;
    }
  }

  function createFetchSignal(): AbortSignal {
    cancelInflightFetches();
    fetchController = new AbortController();
    return fetchController.signal;
  }

  async function fetchLogs(params: LogQuery, signal?: AbortSignal) {
    try {
      loading.value = true;
      error.value = null;

      // Route the raw bar text + dialect to the backend for ALL dialects
      // (including TFQL) so the backend's unified parser handles ANY field —
      // service, severity, k8s.*, host.name, and arbitrary resource attrs —
      // instead of the brittle client-side partial parse. When rawQuery is set
      // the plain `query` param is dropped (else the full query string would be
      // body-text searched and match nothing).
      const rawQuery =
        params.rawQuery ?? (kqlQuery.value ? kqlQuery.value : undefined);

      // Enrich query with active filters so backend can pre-filter
      const enrichedParams: LogQuery = {
        ...params,
        query: rawQuery ? undefined : params.query,
        rawQuery,
        dialect: rawQuery ? selectedDialect.value : undefined,
        limit: params.limit ?? LOGS_DEFAULT_LIMIT,
        services:
          params.services ??
          (selectedServices.value.length > 0
            ? selectedServices.value
            : undefined),
        sources:
          params.sources ??
          (selectedSources.value.length > 0
            ? selectedSources.value
            : undefined),
        severityLevels:
          params.severityLevels ??
          (selectedLevels.value.length > 0
            ? selectedLevels.value
            : undefined),
      };

      const result = await logsApi.query(enrichedParams, signal);

      if (result.status === "error") {
        error.value = result.error || "Failed to fetch logs";
      } else {
        logs.value = result.data;
        total.value = result.total;
        hasMore.value = result.hasMore;
      }
    } catch (e: any) {
      if (
        e?.name === "AbortError" ||
        e?.name === "CanceledError" ||
        e?.code === "ERR_CANCELED"
      )
        return;
      error.value = e instanceof Error ? e.message : "Failed to fetch logs";
    } finally {
      loading.value = false;
    }
  }

  async function fetchMoreLogs(params: LogQuery) {
    if (!hasMore.value || loading.value) return;

    try {
      loading.value = true;
      const result = await logsApi.query({
        ...params,
        offset: logs.value.length,
        services:
          params.services ??
          (selectedServices.value.length > 0
            ? selectedServices.value
            : undefined),
        sources:
          params.sources ??
          (selectedSources.value.length > 0
            ? selectedSources.value
            : undefined),
      });

      if (result.status === "success") {
        logs.value = [...logs.value, ...result.data];
        hasMore.value = result.hasMore;
      }
    } catch (e) {
      error.value =
        e instanceof Error ? e.message : "Failed to fetch more logs";
    } finally {
      loading.value = false;
    }
  }

  async function searchLogs(query: string, start: number, end: number) {
    // The backend now does ALL structured filtering (service/severity/resource
    // attrs) via rawQuery. Client-side `searchQuery` must therefore hold ONLY
    // genuine free-text — never TFQL field:value syntax, which would otherwise
    // be body-text `includes()`-matched here and wrongly empty the table.
    // parseTfqlToStructuredFilters returns bodyQuery = ONLY genuine free-text
    // (plain words + explicit body:/message: terms). Every structured field:value
    // term — service/severity AND resource.host.name/k8s.*/attrs — is left to the
    // backend rawQuery, so a fully-structured query like
    // `resource.host.name:"tfo-master-01"` yields an empty bodyQuery and does NOT
    // re-filter the server rows client-side.
    searchQuery.value = parseTfqlToStructuredFilters(query).bodyQuery || "";
    await Promise.all([
      fetchLogs({ query, start, end }),
      fetchVolume(start, end),
      fetchStats(start, end),
    ]);
  }

  async function fetchByTraceId(traceId: string, start?: number, end?: number) {
    try {
      loading.value = true;
      error.value = null;
      logs.value = await logsApi.getByTraceId(traceId, start, end);
    } catch (e) {
      error.value =
        e instanceof Error ? e.message : "Failed to fetch logs by trace";
    } finally {
      loading.value = false;
    }
  }

  async function fetchServices() {
    try {
      services.value = await logsApi.getServices();
    } catch (e) {
      console.error("Failed to fetch services:", e);
    }
  }

  async function fetchSources() {
    try {
      sources.value = await logsApi.getSources();
    } catch (e) {
      console.error("Failed to fetch sources:", e);
    }
  }

  async function fetchVolume(start: number, end: number, signal?: AbortSignal) {
    try {
      // Send the raw dialect query so the backend parses ANY resource field
      // (service, severity, k8s.*, host.name) uniformly — matching the logs
      // table. Dropdown selections are passed as explicit fields (backend
      // treats explicit fields as winning over parsed ones).
      const filters: {
        query?: string;
        serviceName?: string[];
        severity?: string[];
        source?: string[];
        rawQuery?: string;
        dialect?: string;
      } = {};

      if (kqlQuery.value) {
        filters.rawQuery = kqlQuery.value;
        filters.dialect = selectedDialect.value;
      }

      // Merge dropdown-selected filters (take precedence if both present)
      if (selectedServices.value.length > 0) filters.serviceName = selectedServices.value;
      if (selectedLevels.value.length > 0) filters.severity = selectedLevels.value;
      if (selectedSources.value.length > 0) filters.source = selectedSources.value;

      volumeData.value = await logsApi.getVolume(
        start, end, undefined, signal,
        Object.keys(filters).length > 0 ? filters : undefined,
      );
    } catch (e: any) {
      if (
        e?.name === "AbortError" ||
        e?.name === "CanceledError" ||
        e?.code === "ERR_CANCELED"
      )
        return;
      console.error("Failed to fetch volume:", e);
    }
  }

  async function fetchStats(
    start?: number,
    end?: number,
    signal?: AbortSignal,
  ) {
    try {
      // Send the raw dialect query so the backend parses ANY resource field
      // (service, severity, k8s.*, host.name) uniformly — matching the logs
      // table. Dropdown selections are passed as explicit fields (win).
      const filters: {
        query?: string;
        serviceName?: string[];
        severity?: string[];
        source?: string[];
        rawQuery?: string;
        dialect?: string;
      } = {};

      if (kqlQuery.value) {
        filters.rawQuery = kqlQuery.value;
        filters.dialect = selectedDialect.value;
      }

      // Dropdown selections take precedence
      if (selectedServices.value.length > 0) filters.serviceName = selectedServices.value;
      if (selectedLevels.value.length > 0) filters.severity = selectedLevels.value;
      if (selectedSources.value.length > 0) filters.source = selectedSources.value;

      const hasFilters = Object.keys(filters).length > 0 ? filters : undefined;

      // Fetch current period + previous period in parallel for real trends
      const currentPromise = logsApi.getStats(start, end, signal, hasFilters);

      let previousPromise: Promise<LogStatsResponse> | null = null;
      if (start && end) {
        const duration = end - start;
        previousPromise = logsApi.getStats(start - duration, start, signal, hasFilters);
      }

      const [currentResult, previousResult] = await Promise.all([
        currentPromise,
        previousPromise || Promise.resolve(null),
      ]);

      stats.value = currentResult;
      if (previousResult) {
        previousStats.value = previousResult;
      }
    } catch (e: any) {
      if (
        e?.name === "AbortError" ||
        e?.name === "CanceledError" ||
        e?.code === "ERR_CANCELED"
      )
        return;
      console.error("Failed to fetch log stats:", e);
    }
  }

  function addStreamingLog(log: LogRecord) {
    streamingLogs.value.unshift(log);
    if (streamingLogs.value.length > MAX_STREAMING_LOGS) {
      streamingLogs.value.pop();
    }

    // Also add to main logs if streaming
    if (isStreaming.value) {
      logs.value.unshift(log);
      if (logs.value.length > MAX_STREAMING_LOGS) {
        logs.value.pop();
      }
    }
  }

  function setSelectedServices(newServices: string[]) {
    selectedServices.value = newServices;
  }

  function setSelectedSources(newSources: string[]) {
    selectedSources.value = newSources;
  }

  function setSelectedLevels(newLevels: LogLevel[]) {
    selectedLevels.value = newLevels;
  }

  function setSearchQuery(query: string) {
    searchQuery.value = query;
  }

  function selectLog(log: LogRecord | null) {
    selectedLog.value = log;
  }

  function startStreaming() {
    if (isStreaming.value) return;

    isStreaming.value = true;
    lastStreamTimestamp = Date.now() - 30000; // Start from 30s ago

    // Poll the /tail endpoint every 2 seconds for new logs
    const fetchStreamLogs = async () => {
      if (!isStreaming.value) return;

      try {
        const newLogs = await logsApi.tail(lastStreamTimestamp, 50);

        if (newLogs.length > 0) {
          newLogs.forEach((log) => addStreamingLog(log));
          // Update timestamp to the latest log's timestamp
          const maxTs = Math.max(...newLogs.map((l) => l.timestamp));
          if (maxTs > lastStreamTimestamp) {
            lastStreamTimestamp = maxTs;
          }
        }
      } catch (e) {
        // Silently continue on error — stream will retry
        console.warn("Stream poll failed:", e);
      }
    };

    // Poll every 2 seconds (real backend data)
    streamInterval = window.setInterval(fetchStreamLogs, 2000);

    // Fetch first batch immediately
    fetchStreamLogs();
  }

  function stopStreaming() {
    isStreaming.value = false;

    // Clear interval
    if (streamInterval !== null) {
      clearInterval(streamInterval);
      streamInterval = null;
    }
  }

  function clearLogs() {
    logs.value = [];
    streamingLogs.value = [];
    total.value = 0;
    hasMore.value = false;
    error.value = null;
  }

  /** Reset all search/filter state back to defaults */
  function resetSearch() {
    searchQuery.value = "";
    kqlQuery.value = "";
    parsedFilters.value = [];
    selectedServices.value = [];
    selectedLevels.value = [];
    selectedSources.value = [];
    expandedRows.value = new Set();
  }

  // Explorer Actions
  function setActiveTab(tab: LogsTabType) {
    activeTab.value = tab;
  }

  function setKqlQuery(query: string) {
    kqlQuery.value = query;
  }

  function setDialect(dialect: string) {
    selectedDialect.value = dialect;
  }

  function addFilter(filter: Omit<ParsedFilter, "id">) {
    const newFilter: ParsedFilter = {
      ...filter,
      id: `filter-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    };
    parsedFilters.value.push(newFilter);
  }

  function removeFilter(filterId: string) {
    parsedFilters.value = parsedFilters.value.filter((f) => f.id !== filterId);
  }

  function toggleFilterNegation(filterId: string) {
    const filter = parsedFilters.value.find((f) => f.id === filterId);
    if (filter) {
      filter.negated = !filter.negated;
    }
  }

  function toggleFilterPin(filterId: string) {
    const filter = parsedFilters.value.find((f) => f.id === filterId);
    if (filter) {
      filter.pinned = !filter.pinned;
    }
  }

  function clearAllFilters() {
    parsedFilters.value = parsedFilters.value.filter((f) => f.pinned);
  }

  function toggleSelectedField(fieldPath: string) {
    const index = selectedFields.value.indexOf(fieldPath);
    if (index > -1) {
      selectedFields.value.splice(index, 1);
    } else {
      selectedFields.value.push(fieldPath);
    }
  }

  function setSelectedFields(fields: string[]) {
    selectedFields.value = fields;
  }

  function toggleRowExpansion(logId: string) {
    if (expandedRows.value.has(logId)) {
      expandedRows.value.delete(logId);
    } else {
      expandedRows.value.add(logId);
    }
  }

  function toggleSidebar() {
    sidebarCollapsed.value = !sidebarCollapsed.value;
  }

  // Saved Searches Actions
  function loadSavedSearchesFromStorage() {
    try {
      const stored = localStorage.getItem(SAVED_SEARCHES_KEY);
      if (stored) {
        savedSearches.value = JSON.parse(stored);
      }
    } catch (e) {
      console.error("Failed to load saved searches:", e);
    }
  }

  function saveSavedSearchesToStorage() {
    try {
      localStorage.setItem(
        SAVED_SEARCHES_KEY,
        JSON.stringify(savedSearches.value),
      );
    } catch (e) {
      console.error("Failed to save searches:", e);
    }
  }

  function saveCurrentSearch(name: string) {
    const newSearch: SavedSearch = {
      id: `search-${Date.now()}`,
      name,
      query: kqlQuery.value,
      filters: [...parsedFilters.value],
      columns: [...selectedFields.value],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    savedSearches.value.push(newSearch);
    saveSavedSearchesToStorage();
  }

  function loadSavedSearch(searchId: string) {
    const search = savedSearches.value.find((s) => s.id === searchId);
    if (search) {
      kqlQuery.value = search.query;
      parsedFilters.value = [...search.filters];
      selectedFields.value = [...search.columns];
    }
  }

  function deleteSavedSearch(searchId: string) {
    savedSearches.value = savedSearches.value.filter((s) => s.id !== searchId);
    saveSavedSearchesToStorage();
  }

  // Analytics Actions — fetch from real ClickHouse data (mock fallback in API layer)
  async function fetchAnalytics(start: number, end: number) {
    // Merge dropdown selections with TFQL-derived filters
    let activeSources =
      selectedSources.value.length > 0 ? selectedSources.value : undefined;
    let activeServices =
      selectedServices.value.length > 0 ? selectedServices.value : undefined;

    if (kqlQuery.value) {
      const tfql = parseTfqlToStructuredFilters(kqlQuery.value);
      if (tfql.serviceName?.length && !activeServices) activeServices = tfql.serviceName;
      if (tfql.source?.length && !activeSources) activeSources = tfql.source;
    }

    // Use allSettled so partial failures don't block the entire UI.
    // Each call resolves independently — a slow patterns query won't block topErrors/serviceBreakdown.
    const [patternsSettled, errorsSettled, svcSettled] = await Promise.allSettled([
      logsApi.getPatterns(start, end, LOGS_PATTERNS_LIMIT, activeSources, activeServices),
      logsApi.getTopErrors(start, end, 10, activeSources, activeServices),
      logsApi.getServiceBreakdown(start, end, 20, activeSources, activeServices),
    ]);

    if (patternsSettled.status === "fulfilled") {
      logPatterns.value = patternsSettled.value.patterns;
      totalLogCount.value = patternsSettled.value.total;
    } else {
      console.error("[LogsStore] Patterns fetch failed:", patternsSettled.reason);
      logPatterns.value = [];
      totalLogCount.value = 0;
    }

    if (errorsSettled.status === "fulfilled") {
      topErrors.value = errorsSettled.value;
    } else {
      console.error("[LogsStore] TopErrors fetch failed:", errorsSettled.reason);
      topErrors.value = [];
    }

    if (svcSettled.status === "fulfilled") {
      serviceBreakdowns.value = svcSettled.value;
    } else {
      console.error("[LogsStore] ServiceBreakdown fetch failed:", svcSettled.reason);
      serviceBreakdowns.value = [];
    }
  }

  // Alerts Actions
  function generateMockAlerts() {
    logAlertRules.value = [
      {
        id: "rule-1",
        name: "High Error Rate",
        description: "Alert when error count exceeds threshold",
        query: "severityText:error OR severityText:fatal",
        conditions: [
          { field: "count", operator: ">", value: 100, timeWindow: 300 },
        ],
        severity: "critical",
        enabled: true,
        createdAt: Date.now() - 86400000,
        updatedAt: Date.now() - 3600000,
      },
      {
        id: "rule-2",
        name: "Authentication Failures",
        description: "Alert on multiple auth failures",
        query: "body:*authentication failed*",
        conditions: [
          { field: "count", operator: ">", value: 50, timeWindow: 600 },
        ],
        severity: "warning",
        enabled: true,
        createdAt: Date.now() - 172800000,
        updatedAt: Date.now() - 7200000,
      },
    ];

    triggeredAlerts.value = [
      {
        id: "alert-1",
        ruleId: "rule-1",
        ruleName: "High Error Rate",
        status: "firing",
        firedAt: Date.now() - 1800000,
        value: 156,
        service: "api-gateway",
        message: "156 errors in the last 5 minutes",
      },
      {
        id: "alert-2",
        ruleId: "rule-1",
        ruleName: "High Error Rate",
        status: "resolved",
        firedAt: Date.now() - 7200000,
        resolvedAt: Date.now() - 5400000,
        value: 112,
        service: "user-service",
        message: "112 errors in the last 5 minutes",
      },
      {
        id: "alert-3",
        ruleId: "rule-2",
        ruleName: "Authentication Failures",
        status: "resolved",
        firedAt: Date.now() - 10800000,
        resolvedAt: Date.now() - 9000000,
        value: 67,
        service: "auth-service",
        message: "67 auth failures in the last 10 minutes",
      },
    ];
  }

  /** Fetch alert rules from backend (log-targeted rules only) */
  async function fetchAlertRules() {
    if (config.useMock) {
      generateMockAlerts();
      return;
    }
    try {
      const result = await alertingApi.listRules({ queryTarget: "logs" });
      logAlertRules.value = result.items;
    } catch (e) {
      console.error("Failed to fetch alert rules:", e);
    }
  }

  /** Fetch triggered alert instances from backend */
  async function fetchTriggeredAlerts() {
    if (config.useMock) return; // already populated by generateMockAlerts
    try {
      const result = await alertingApi.listInstances();
      // Filter to only instances from log-targeted rules
      const ruleIds = new Set(logAlertRules.value.map((r) => r.id));
      triggeredAlerts.value = result.items.filter((a) => ruleIds.has(a.ruleId));
    } catch (e) {
      console.error("Failed to fetch triggered alerts:", e);
    }
  }

  /** Toggle alert rule enabled/disabled */
  async function toggleAlertRule(ruleId: string, enabled: boolean) {
    if (config.useMock) {
      const rule = logAlertRules.value.find((r) => r.id === ruleId);
      if (rule) rule.enabled = enabled;
      return;
    }
    const success = enabled
      ? await alertingApi.enableRule(ruleId)
      : await alertingApi.disableRule(ruleId);
    if (success) {
      const rule = logAlertRules.value.find((r) => r.id === ruleId);
      if (rule) rule.enabled = enabled;
    }
  }

  /** Delete an alert rule */
  async function deleteAlertRule(ruleId: string) {
    if (config.useMock) {
      logAlertRules.value = logAlertRules.value.filter((r) => r.id !== ruleId);
      triggeredAlerts.value = triggeredAlerts.value.filter(
        (a) => a.ruleId !== ruleId,
      );
      return;
    }
    const success = await alertingApi.deleteRule(ruleId);
    if (success) {
      logAlertRules.value = logAlertRules.value.filter((r) => r.id !== ruleId);
      triggeredAlerts.value = triggeredAlerts.value.filter(
        (a) => a.ruleId !== ruleId,
      );
    }
  }

  /** Create a new alert rule */
  async function createAlertRule(data: {
    name: string;
    description?: string;
    query: string;
    severity: string;
    conditions: any[];
    useDefaultChannels?: boolean;
    channelIds?: string[];
  }) {
    if (config.useMock) {
      const newRule: LogAlertRule = {
        id: `rule-${Date.now()}`,
        name: data.name,
        description: data.description || "",
        query: data.query,
        conditions: data.conditions,
        severity: data.severity as "info" | "warning" | "critical",
        enabled: true,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        useDefaultChannels: data.useDefaultChannels !== false,
        channelIds: data.channelIds || [],
      };
      logAlertRules.value.push(newRule);
      return newRule;
    }
    const notificationChannels =
      !data.useDefaultChannels && data.channelIds?.length
        ? data.channelIds.map((id) => ({ channelId: id, sendOnResolve: true }))
        : undefined;
    const rule = await alertingApi.createRule({
      name: data.name,
      description: data.description,
      severity: data.severity,
      conditions: data.conditions,
      queryString: data.query,
      queryLanguage: "tfql",
      queryTarget: "logs",
      evaluationInterval: "1m",
      forDuration: "5m",
      notificationChannels,
    });
    if (rule) {
      logAlertRules.value.push(rule);
    }
    return rule;
  }

  /** Update an existing alert rule */
  async function updateAlertRule(
    ruleId: string,
    data: {
      name: string;
      description?: string;
      query: string;
      severity: string;
      conditions: any[];
      useDefaultChannels?: boolean;
      channelIds?: string[];
    },
  ) {
    if (config.useMock) {
      const idx = logAlertRules.value.findIndex((r) => r.id === ruleId);
      if (idx > -1) {
        logAlertRules.value[idx] = {
          ...logAlertRules.value[idx],
          ...data,
          severity: data.severity as "info" | "warning" | "critical",
          useDefaultChannels: data.useDefaultChannels !== false,
          channelIds: data.channelIds || [],
          updatedAt: Date.now(),
        };
      }
      return;
    }
    const notificationChannels =
      !data.useDefaultChannels && data.channelIds?.length
        ? data.channelIds.map((id) => ({ channelId: id, sendOnResolve: true }))
        : undefined;
    const updated = await alertingApi.updateRule(ruleId, {
      name: data.name,
      description: data.description,
      severity: data.severity,
      conditions: data.conditions,
      queryString: data.query,
      queryLanguage: "tfql",
      queryTarget: "logs",
      notificationChannels,
    });
    if (updated) {
      const idx = logAlertRules.value.findIndex((r) => r.id === ruleId);
      if (idx > -1) {
        logAlertRules.value[idx] = updated;
      }
    }
  }

  // Initialize saved searches on store creation
  loadSavedSearchesFromStorage();

  return {
    // State
    logs,
    streamingLogs,
    services,
    selectedServices,
    selectedLevels,
    sources,
    selectedSources,
    searchQuery,
    volumeData,
    stats,
    previousStats,
    loading,
    error,
    total,
    hasMore,
    isStreaming,
    selectedLog,
    // Explorer State
    activeTab,
    kqlQuery,
    selectedDialect,
    parsedFilters,
    availableFields,
    selectedFields,
    expandedRows,
    savedSearches,
    sidebarCollapsed,
    // Analytics State
    logPatterns,
    totalLogCount,
    topErrors,
    serviceBreakdowns,
    // Alerts State
    logAlertRules,
    triggeredAlerts,
    // Getters
    filteredLogs,
    logsByLevel,
    normalizedBySeverity,
    previousNormalizedBySeverity,
    distributionByLevel,
    totalLogs,
    errorCount,
    recentLogs,
    extractedFields,
    kqlFilteredLogs,
    // Actions
    createFetchSignal,
    cancelInflightFetches,
    fetchLogs,
    fetchMoreLogs,
    searchLogs,
    fetchByTraceId,
    fetchServices,
    fetchSources,
    fetchVolume,
    fetchStats,
    addStreamingLog,
    setSelectedServices,
    setSelectedSources,
    setSelectedLevels,
    setSearchQuery,
    selectLog,
    startStreaming,
    stopStreaming,
    clearLogs,
    resetSearch,
    // Explorer Actions
    setActiveTab,
    setKqlQuery,
    setDialect,
    addFilter,
    removeFilter,
    toggleFilterNegation,
    toggleFilterPin,
    clearAllFilters,
    toggleSelectedField,
    setSelectedFields,
    toggleRowExpansion,
    toggleSidebar,
    // Saved Searches Actions
    loadSavedSearchesFromStorage,
    saveCurrentSearch,
    loadSavedSearch,
    deleteSavedSearch,
    // Analytics Actions
    fetchAnalytics,
    // Alerts Actions
    generateMockAlerts,
    fetchAlertRules,
    fetchTriggeredAlerts,
    toggleAlertRule,
    deleteAlertRule,
    createAlertRule,
    updateAlertRule,
  };
});
