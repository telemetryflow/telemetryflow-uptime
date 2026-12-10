/**
 * useTraceDetail — Composable owning ALL state/data logic for the Trace
 * Detail page.
 *
 * Responsibilities:
 *  - Trace fetching (by traceId) and related-logs fetching
 *  - Aggregated waterfall tree building (grouped by service::operation)
 *  - Flame graph levels computation (parent-relative sizing + self-time)
 *  - Trace stats + related-logs stats derivation
 *  - Span / log selection + detail-panel coordination
 *  - Tab management (waterfall / flamegraph / logs)
 *  - Tooltip configuration for the flame graph
 *  - Log table columns (with action handlers)
 *
 * The composable does NOT own navigation — the orchestrator handles the
 * back button. The Pinia tracesStore holds the selected trace/span.
 */
import {
  ref,
  computed,
  watch,
  onMounted,
  h,
  type ComputedRef,
  type Ref,
} from "vue";
import { useI18n } from "vue-i18n";
import { NTag } from "naive-ui";
import TfoTableActions from "@/platform/components/tables/TfoTableActions.vue";
import { timeCell } from "@/platform";
import { useTracesStore, useLogsStore, useAppStore } from "@/store";
import { useTimeRangeStore } from "@/platform/stores/time-range";
import { storeToRefs } from "pinia";
import type { Span, LogRecord, AggWaterfallNode, FlatAggNode, AggFlameNode } from "@/types";
import { formatTimestamp, formatDuration } from "@/utils/format";
import {
  levelColors,
  copyToClipboard,
  formatJsonWithLineNumbers,
} from "@/utils";
import { getTooltipSize, getTooltipColors } from "@/config/theme";

// ---------------------------------------------------------------------------
// Domain types — re-exported from @/types for backward compatibility
export type { AggWaterfallNode, FlatAggNode, AggFlameNode } from "@/types";

/** Derived trace-level stats shown in the stat cards. */
export interface TraceDetailStats {
  duration: string;
  spanCount: number;
  serviceCount: number;
  errorCount: number;
}

export type TraceDetailTab = "waterfall" | "flamegraph" | "logs";

export interface UseTraceDetailOptions {
  traceId: ComputedRef<string> | Ref<string>;
  initialTab?: TraceDetailTab;
}

// ---------------------------------------------------------------------------
// Vibrant service palette — maximally distinct, saturated colors for
// multi-service traces. NO red/rose shades (reserved for errors).
// ---------------------------------------------------------------------------
const SERVICE_COLORS = [
  "#3b82f6", "#22c55e", "#f59e0b", "#a855f7", "#06b6d4",
  "#f97316", "#ec4899", "#14b8a6", "#6366f1", "#84cc16",
  "#0ea5e9", "#d946ef", "#eab308", "#10b981", "#8b5cf6",
  "#0891b2", "#ea580c", "#2563eb", "#16a34a", "#c026d3",
];

// 50 alternating bright <-> dark colors for single-service operation coloring.
// NO red/rose shades (reserved for errors).
const OPERATION_COLORS = [
  "#3b82f6", "#8b4513",
  "#22c55e", "#9333ea",
  "#f59e0b", "#0e7490",
  "#ec4899", "#15803d",
  "#06b6d4", "#7c3aed",
  "#f97316", "#4f46e5",
  "#14b8a6", "#c026d3",
  "#84cc16", "#6d28d9",
  "#a855f7", "#b45309",
  "#0ea5e9", "#a21caf",
  "#d946ef", "#047857",
  "#eab308", "#1d4ed8",
  "#10b981", "#4338ca",
  "#6366f1", "#ca8a04",
  "#0891b2", "#7e22ce",
  "#ea580c", "#059669",
  "#2563eb", "#4d7c0f",
  "#16a34a", "#0369a1",
  "#d97706", "#0f766e",
  "#db2777", "#65a30d",
  "#0284c7", "#a16207",
  "#c2410c", "#0d9488",
  "#7c2d12", "#2dd4bf",
  "#581c87", "#86efac",
  "#1e3a5f", "#fbbf24",
];

// ---------------------------------------------------------------------------
// Composable
// ---------------------------------------------------------------------------

export function useTraceDetail(options: UseTraceDetailOptions) {
  const { traceId, initialTab = "waterfall" } = options;

  const { t } = useI18n();
  const appStore = useAppStore();
  const tracesStore = useTracesStore();
  const logsStore = useLogsStore();
  const timeRangeStore = useTimeRangeStore();
  const { timezone } = storeToRefs(timeRangeStore);

  // --- Tab + selection state ----------------------------------------------
  const activeTab = ref<TraceDetailTab>(initialTab);
  const selectedLog = ref<LogRecord | null>(null);

  // --- Tooltip configuration (small size for flame graph) ------------------
  const tooltipSize = getTooltipSize("small");
  const tooltipColors = computed(() => getTooltipColors(appStore.isDarkMode));

  // --- Trace + logs derived data -------------------------------------------
  const trace = computed(() => tracesStore.selectedTrace);
  const loading = computed(() => tracesStore.loading);
  const logs = computed(() => logsStore.logs);

  const sortedSpans = computed(() => {
    if (!trace.value) return [];
    return [...trace.value.spans].sort((a, b) => a.startTime - b.startTime);
  });

  const traceStartTime = computed(() => {
    if (!trace.value || sortedSpans.value.length === 0) return 0;
    return Math.min(...sortedSpans.value.map((s) => s.startTime));
  });

  const traceDuration = computed(() => {
    if (!trace.value) return 0;
    return trace.value.duration;
  });

  const traceStats = computed<TraceDetailStats | null>(() => {
    if (!trace.value) return null;
    return {
      duration: formatDuration(trace.value.duration),
      spanCount: trace.value.spanCount,
      serviceCount: trace.value.services.length,
      errorCount: trace.value.errorCount,
    };
  });

  const relatedLogsTotalCount = computed(() => logsStore.logs.length);
  const relatedLogsErrorCount = computed(
    () =>
      logsStore.logs.filter(
        (log) => log.severityText === "error" || log.severityText === "fatal",
      ).length,
  );

  // --- Build children-of-span lookup for fast tree construction ------------
  const childrenOfSpan = computed(() => {
    const map = new Map<string, Span[]>();
    const spanIdSet = new Set(sortedSpans.value.map((s) => s.spanId));
    for (const span of sortedSpans.value) {
      if (span.parentSpanId && spanIdSet.has(span.parentSpanId)) {
        const siblings = map.get(span.parentSpanId) || [];
        siblings.push(span);
        map.set(span.parentSpanId, siblings);
      }
    }
    return map;
  });

  // --- Aggregated waterfall tree (grouped by service::operation) -----------
  const expandedAggNodes = ref<Set<string>>(new Set());

  const aggWaterfallTree = computed((): AggWaterfallNode[] => {
    if (!trace.value || sortedSpans.value.length === 0) return [];

    const spanIdSet = new Set(sortedSpans.value.map((s) => s.spanId));
    const rootSpans = sortedSpans.value.filter(
      (s) => !s.parentSpanId || !spanIdSet.has(s.parentSpanId),
    );

    function buildLevel(
      spans: Span[],
      depth: number,
      parentPath: string,
    ): AggWaterfallNode[] {
      if (spans.length === 0 || depth > 50) return [];

      const groups = new Map<string, Span[]>();
      const groupOrder: string[] = [];
      for (const span of spans) {
        const key = `${span.serviceName}::${span.name}`;
        if (!groups.has(key)) {
          groups.set(key, []);
          groupOrder.push(key);
        }
        groups.get(key)!.push(span);
      }

      const nodes: AggWaterfallNode[] = [];
      for (const key of groupOrder) {
        const groupSpans = groups.get(key)!;
        const durations = groupSpans.map((s) => s.duration);
        const totalDur = durations.reduce((a, b) => a + b, 0);
        const errors = groupSpans.filter(
          (s) => s.status.code === "error",
        ).length;
        const nodeId = `${parentPath}/${key}`;

        const allChildren: Span[] = [];
        for (const span of groupSpans) {
          const children = childrenOfSpan.value.get(span.spanId) || [];
          allChildren.push(...children);
        }

        const children = buildLevel(allChildren, depth + 1, nodeId);

        let earliestStart = Math.min(...groupSpans.map((s) => s.startTime));
        let latestEnd = Math.max(
          ...groupSpans.map((s) => s.startTime + s.duration),
        );

        for (const child of children) {
          earliestStart = Math.min(earliestStart, child.earliestStart);
          latestEnd = Math.max(latestEnd, child.latestEnd);
        }

        nodes.push({
          id: nodeId,
          serviceName: groupSpans[0].serviceName,
          operationName: groupSpans[0].name,
          spans: groupSpans,
          children,
          count: groupSpans.length,
          avgDuration: totalDur / groupSpans.length,
          minDuration: Math.min(...durations),
          maxDuration: Math.max(...durations),
          totalDuration: totalDur,
          errorCount: errors,
          depth,
          earliestStart,
          latestEnd,
        });
      }

      nodes.sort((a, b) => a.earliestStart - b.earliestStart);
      return nodes;
    }

    return buildLevel(rootSpans, 0, "root");
  });

  // --- Flatten aggregated tree for rendering -------------------------------
  const flattenedAggTree = computed((): FlatAggNode[] => {
    const result: FlatAggNode[] = [];

    function flatten(nodes: AggWaterfallNode[]) {
      for (const node of nodes) {
        const isExpanded = expandedAggNodes.value.has(node.id);
        result.push({ ...node, isExpanded });
        if (isExpanded && node.children.length > 0) {
          flatten(node.children);
        }
      }
    }

    flatten(aggWaterfallTree.value);
    return result;
  });

  // --- Expand / collapse helpers -------------------------------------------
  function toggleAggNode(nodeId: string) {
    if (expandedAggNodes.value.has(nodeId)) {
      expandedAggNodes.value.delete(nodeId);
    } else {
      expandedAggNodes.value.add(nodeId);
    }
    expandedAggNodes.value = new Set(expandedAggNodes.value);
  }

  function expandAllAgg() {
    const allIds = new Set<string>();
    function collect(nodes: AggWaterfallNode[]) {
      for (const node of nodes) {
        allIds.add(node.id);
        collect(node.children);
      }
    }
    collect(aggWaterfallTree.value);
    expandedAggNodes.value = allIds;
  }

  function collapseAllAgg() {
    expandedAggNodes.value = new Set();
  }

  // --- Aggregated node timeline position -----------------------------------
  function getAggPosition(node: AggWaterfallNode) {
    const off =
      ((node.earliestStart - traceStartTime.value) / traceDuration.value) * 100;
    const width =
      ((node.latestEnd - node.earliestStart) / traceDuration.value) * 100;
    return {
      left: `${Math.max(0, off)}%`,
      width: `${Math.max(0.5, width)}%`,
    };
  }

  // --- Stable operation color map ------------------------------------------
  const operationColorMap = computed(() => {
    const map = new Map<string, number>();
    if (!trace.value) return map;
    let idx = 0;
    for (const node of aggWaterfallTree.value) {
      assignColorsRecursive(node, map, idx);
      idx = map.size;
    }
    return map;
  });

  function assignColorsRecursive(
    node: AggWaterfallNode,
    map: Map<string, number>,
    startIdx: number,
  ): void {
    const key = `${node.serviceName}::${node.operationName}`;
    if (!map.has(key)) {
      map.set(key, map.size);
    }
    for (const child of node.children) {
      assignColorsRecursive(child, map, startIdx);
    }
  }

  function getSpanColor(span: Span): string {
    if (span.status.code === "error") return "#ef4444";
    const services = tracesStore.traceServices;
    if (services.length > 1) {
      const index = services.indexOf(span.serviceName);
      return SERVICE_COLORS[index % SERVICE_COLORS.length];
    }
    const key = `${span.serviceName}::${span.name}`;
    const idx = operationColorMap.value.get(key) ?? 0;
    return OPERATION_COLORS[idx % OPERATION_COLORS.length];
  }

  // --- Flame graph levels (parent-relative sizing + self-time) -------------
  const flameGraphLevels = computed((): AggFlameNode[][] => {
    if (!trace.value || aggWaterfallTree.value.length === 0) return [];

    const result: AggFlameNode[][] = [];

    function processLevel(
      nodes: AggWaterfallNode[],
      parentLeft: number,
      parentWidth: number,
      parentNode: AggWaterfallNode | null,
      depth: number,
    ) {
      while (result.length <= depth) result.push([]);

      const childrenSum = nodes.reduce((s, n) => s + n.totalDuration, 0);
      const parentTotal = parentNode ? parentNode.totalDuration : childrenSum;
      const denominator = Math.max(parentTotal, childrenSum, 1);
      const hasSelfTime = parentNode && parentTotal > childrenSum;
      const selfDuration = hasSelfTime ? parentTotal - childrenSum : 0;

      const items = nodes.map((n) => ({
        node: n,
        pct: (n.totalDuration / denominator) * 100,
        rawWidth: (n.totalDuration / denominator) * parentWidth,
      }));
      if (hasSelfTime) {
        items.push({
          node: null as any,
          pct: (selfDuration / denominator) * 100,
          rawWidth: (selfDuration / denominator) * parentWidth,
        });
      }

      const minBarWidth = 0.3;
      let widths = items.map((it) => Math.max(minBarWidth, it.rawWidth));
      const totalWidth = widths.reduce((s, w) => s + w, 0);
      if (totalWidth > parentWidth) {
        const scale = parentWidth / totalWidth;
        widths = widths.map((w) => w * scale);
      }

      let currentLeft = parentLeft;
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        const width = widths[i];
        const nodeChildrenTotal = node.children.reduce(
          (s, c) => s + c.totalDuration,
          0,
        );

        result[depth].push({
          id: node.id,
          serviceName: node.serviceName,
          operationName: node.operationName,
          count: node.count,
          totalDuration: node.totalDuration,
          selfTime: Math.max(0, node.totalDuration - nodeChildrenTotal),
          percentage: items[i].pct,
          left: currentLeft,
          width,
          representativeSpan: node.spans[0],
        });

        if (node.children.length > 0) {
          processLevel(node.children, currentLeft, width, node, depth + 1);
        }

        currentLeft += width;
      }

      if (hasSelfTime && parentNode) {
        const selfWidth = widths[nodes.length];
        result[depth].push({
          id: `${parentNode.id}-self`,
          serviceName: parentNode.serviceName,
          operationName: parentNode.operationName,
          count: parentNode.count,
          totalDuration: selfDuration,
          selfTime: selfDuration,
          percentage: items[nodes.length].pct,
          left: currentLeft,
          width: selfWidth,
          representativeSpan: parentNode.spans[0],
          isSelfTime: true,
        });
      }
    }

    processLevel(aggWaterfallTree.value, 0, 100, null, 0);
    return result;
  });

  // --- Span / log selection (mutually exclusive) ---------------------------
  function selectSpan(span: Span | null) {
    if (span) selectedLog.value = null;
    tracesStore.selectSpan(span);
  }

  function handleViewLogDetails(log: LogRecord) {
    tracesStore.selectSpan(null);
    selectedLog.value = log;
  }

  function handleLogRowClick(row: LogRecord) {
    handleViewLogDetails(row);
  }

  function clearSelectedLog() {
    selectedLog.value = null;
  }

  const showSpanDrawer = computed({
    get: () => tracesStore.selectedSpan !== null,
    set: (value: boolean) => {
      if (!value) tracesStore.selectSpan(null);
    },
  });

  const showLogDrawer = computed({
    get: () => selectedLog.value !== null,
    set: (value: boolean) => {
      if (!value) selectedLog.value = null;
    },
  });

  // --- Line-numbered JSON for the detail drawers ---------------------------
  const spanJsonLines = computed(() => {
    if (!tracesStore.selectedSpan) return { lineNumbers: [], lines: [] };
    return formatJsonWithLineNumbers(tracesStore.selectedSpan);
  });

  const logJsonLines = computed(() => {
    if (!selectedLog.value) return { lineNumbers: [], lines: [] };
    return formatJsonWithLineNumbers(selectedLog.value);
  });

  // --- Log table columns (action handler baked in) -------------------------
  // computed so NaiveUI re-renders when timezone changes
  const logColumns = computed(() => {
    const _tz = timezone.value; // track timezone dep
    return [
    {
      title: t("telemetry.traces.colTimestamp"),
      subtitle: t("telemetry.traces.colTimestampSub"),
      key: "timestamp",
      width: 200,
      sorter: (a: LogRecord, b: LogRecord) => a.timestamp - b.timestamp,
      render: (row: LogRecord) => timeCell(row.timestamp),
    },
    {
      title: t("telemetry.traces.colLevel"),
      subtitle: t("telemetry.traces.colLevelSub"),
      key: "severityText",
      width: 100,
      sorter: (a: LogRecord, b: LogRecord) => a.severityNumber - b.severityNumber,
      render: (row: LogRecord) => {
        const style = levelColors[row.severityText] || levelColors.info;
        return h(
          NTag,
          {
            size: "small",
            bordered: false,
            style: {
              backgroundColor: style.bg,
              color: style.color,
              fontWeight: "700",
            },
          },
          () => row.severityText.toUpperCase(),
        );
      },
    },
    {
      title: t("telemetry.traces.colService"),
      subtitle: t("telemetry.traces.colServiceSub"),
      key: "service",
      width: 180,
      sorter: (a: LogRecord, b: LogRecord) =>
        (a.resource?.["service.name"] || "").localeCompare(
          b.resource?.["service.name"] || "",
        ),
      render: (row: LogRecord) =>
        h(
          NTag,
          { size: "small", type: "info" },
          () => row.resource?.["service.name"] || "-",
        ),
    },
    {
      title: t("telemetry.traces.colMessage"),
      subtitle: t("telemetry.traces.colMessageSub"),
      key: "body",
      ellipsis: { tooltip: true },
      sorter: (a: LogRecord, b: LogRecord) => a.body.localeCompare(b.body),
      render: (row: LogRecord) => h("span", { class: "log-message" }, row.body),
    },
    {
      title: t("telemetry.traces.colAction"),
      key: "actions",
      width: 120,
      align: "center" as const,
      render: (row: LogRecord) =>
        h(TfoTableActions, {
          actions: [
            { key: "view", icon: "magnify", label: t("telemetry.traces.viewDetails") },
          ],
          onAction: (key: string) => {
            if (key === "view") handleViewLogDetails(row);
          },
        }),
    },
    ];
  });

  // --- Auto-expand ALL levels when aggregated tree loads -------------------
  // Span Waterfall defaults to fully expanded (every span row visible) so the
  // trace reads top-to-bottom on open. The user can still collapse afterwards
  // via the per-row toggle or Collapse All (guarded on size === 0 so it only
  // seeds on a fresh load, never overriding a manual collapse).
  watch(
    aggWaterfallTree,
    (tree) => {
      if (tree.length > 0 && expandedAggNodes.value.size === 0) {
        const nodesToExpand = new Set<string>();
        const collectAll = (nodes: AggWaterfallNode[]) => {
          for (const node of nodes) {
            nodesToExpand.add(node.id);
            collectAll(node.children);
          }
        };
        collectAll(tree);
        expandedAggNodes.value = nodesToExpand;
      }
    },
    { immediate: true },
  );

  // --- Data fetching -------------------------------------------------------
  async function loadTraceAndLogs(id: string) {
    await tracesStore.fetchTraceById(id);
    const currentTrace = tracesStore.selectedTrace;
    if (currentTrace) {
      const buffer = 60000; // 1 minute buffer before/after trace
      const start = Math.floor(currentTrace.startTime - buffer);
      const end = Math.ceil(currentTrace.startTime + currentTrace.duration + buffer);
      await logsStore.fetchByTraceId(id, start, end);
    } else {
      await logsStore.fetchByTraceId(id);
    }
  }

  onMounted(async () => {
    await loadTraceAndLogs(traceId.value);
  });

  watch(traceId, async (newId) => {
    await loadTraceAndLogs(newId);
  });

  return {
    // stores (passthrough for the orchestrator)
    tracesStore,
    logsStore,
    appStore,
    // state
    activeTab,
    selectedLog,
    showSpanDrawer,
    showLogDrawer,
    // trace data
    trace,
    loading,
    logs,
    sortedSpans,
    traceDuration,
    traceStats,
    relatedLogsTotalCount,
    relatedLogsErrorCount,
    // waterfall
    flattenedAggTree,
    toggleAggNode,
    expandAllAgg,
    collapseAllAgg,
    getAggPosition,
    getSpanColor,
    // flame graph
    flameGraphLevels,
    tooltipSize,
    tooltipColors,
    // selection
    selectSpan,
    handleViewLogDetails,
    handleLogRowClick,
    clearSelectedLog,
    // json viewers
    spanJsonLines,
    logJsonLines,
    // log table
    logColumns,
    // utilities
    copyToClipboard,
    formatTimestamp,
    formatDuration,
  };
}
