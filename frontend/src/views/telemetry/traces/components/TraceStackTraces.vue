<script setup lang="ts">
/**
 * TraceStackTraces — stack-trace analysis rendered below the Flame Graph.
 *
 * Two complementary views, both inside the ONE "Stack Traces" section card,
 * chart FIRST then table:
 *
 *  1. Stack Profile Over Time (TfoChartPanel, widget-id TRC10017) — the
 *     "flame graph along the TIME axis": a STACKED BAR chart (profiling per
 *     time unit). The trace window [minStart, maxEnd] is bucketed and each
 *     span's duration is attributed to the buckets its [start, end] interval
 *     overlaps, stacked by OPERATION (the flame-graph frame) — so every time
 *     slice stacks into many layers (not a single block) showing the
 *     composition of active stack time, even for a single-service trace.
 *
 *  2. Call Stacks (TfoDataTable) — ordered root-to-leaf call stacks derived
 *     from the same spans. Each leaf span is walked up its parentSpanId chain
 *     to the root, producing one ordered stack. The leftmost column labels
 *     each stack by its terminating operation ("<service> · <operation>")
 *     rather than a meaningless "Stack N".
 *
 * All derived from the REAL `spans` (same data the flame graph uses) — NO
 * fabrication. Empty span set falls back to TfoEmptyState.
 *
 * widget-id: TRC10017 — Stack Profile Over Time
 * datatableId: TRC30002 — Call Stacks
 */
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import { NTag } from "naive-ui";
import type { EChartsOption } from "echarts";
import { TfoSectionCard, TfoDataTable, TfoEmptyState, timeCell } from "@/platform";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import type { ChartDisplayType } from "@/platform/components/charts/TfoChartTypeToggle.vue";
import type { Span } from "@/types";
import { formatDuration } from "@/utils/format";
import { SERIES_COLORS } from "@/utils/chartColors";

const { t } = useI18n();

const props = defineProps<{
  spans: Span[];
  loading?: boolean;
}>();

// Controlled (group-aware) sort for the Call Stacks table. Only the merged
// columns (Timestamp / Call Stack) are sortable, and they reorder whole STACKS
// — never individual rows — so the rowSpan merge stays intact. Default: newest
// stack first (timestamp descend).
type StackSortKey = "timestamp" | "stackLabel";
type StackSortOrder = "ascend" | "descend";
const sortState = ref<{ key: StackSortKey; order: StackSortOrder }>({
  key: "timestamp",
  order: "descend",
});
function onSorterChange(
  sorter: { columnKey?: string | number; order?: "ascend" | "descend" | false } | null,
): void {
  // naive-ui emits null / order:false when a column is toggled off — fall back
  // to the default (timestamp descend) so the merge order is always defined.
  const key = sorter?.columnKey;
  if (!sorter || !sorter.order || (key !== "timestamp" && key !== "stackLabel")) {
    sortState.value = { key: "timestamp", order: "descend" };
    return;
  }
  sortState.value = { key, order: sorter.order };
}

// ── 1. Stack Profile Over Time (stacked bar) ─────────────────────────────────

// Number of time buckets the trace window is sliced into.
const BUCKET_COUNT = 48;
// Max distinct operation layers before the long tail folds into "Other" — keeps
// the flame stack readable while still showing many layers.
const MAX_STACK_SERIES = 12;

interface StackSeries {
  name: string;
  data: [number, number][];
}

// Bucket the trace timeline and attribute each span's duration (ms) to the
// buckets its [start, end] interval overlaps, grouped by OPERATION (span name).
// Operation = the flame-graph "frame", so a single-service trace still stacks
// into many layers per time slice instead of one solid block.
const stackSeries = computed<StackSeries[]>(() => {
  const spans = props.spans;
  if (!spans.length) return [];

  let minStart = Infinity;
  let maxEnd = -Infinity;
  for (const span of spans) {
    const start = span.startTime;
    const end = span.startTime + span.duration;
    if (start < minStart) minStart = start;
    if (end > maxEnd) maxEnd = end;
  }

  const windowMs = maxEnd - minStart;
  // Degenerate window (all spans instantaneous / single timestamp) → 1ms guard.
  const span0 = windowMs > 0 ? windowMs : 1;
  const bucketWidth = span0 / BUCKET_COUNT;
  const bucketMid = (i: number) => minStart + (i + 0.5) * bucketWidth;

  // operation → per-bucket accumulated active ms, plus its grand total (ranking).
  const byOp = new Map<string, number[]>();
  const totalByOp = new Map<string, number>();

  for (const span of spans) {
    const op = span.name || t("common.unknown");
    const start = span.startTime;
    const end = span.startTime + span.duration;

    let buckets = byOp.get(op);
    if (!buckets) {
      buckets = new Array<number>(BUCKET_COUNT).fill(0);
      byOp.set(op, buckets);
    }

    // First / last bucket this span touches.
    const firstIdx = Math.max(0, Math.floor((start - minStart) / bucketWidth));
    const lastIdx = Math.min(
      BUCKET_COUNT - 1,
      Math.floor((end - minStart) / bucketWidth),
    );

    for (let i = firstIdx; i <= lastIdx; i += 1) {
      const bucketStart = minStart + i * bucketWidth;
      const bucketEnd = bucketStart + bucketWidth;
      // Overlap (ms) of the span within this bucket.
      const overlap = Math.min(end, bucketEnd) - Math.max(start, bucketStart);
      if (overlap > 0) {
        buckets[i] += overlap;
        totalByOp.set(op, (totalByOp.get(op) ?? 0) + overlap);
      }
    }
  }

  // Rank operations by total active ms (deterministic colors + legend). Keep the
  // top MAX_STACK_SERIES as their own flame layer; fold the tail into "Other".
  const ranked = Array.from(totalByOp.entries()).sort((a, b) => b[1] - a[1]);
  const keep = new Set(ranked.slice(0, MAX_STACK_SERIES).map(([op]) => op));

  const otherBuckets = new Array<number>(BUCKET_COUNT).fill(0);
  let hasOther = false;
  for (const [op, buckets] of byOp) {
    if (keep.has(op)) continue;
    hasOther = true;
    for (let i = 0; i < BUCKET_COUNT; i += 1) otherBuckets[i] += buckets[i];
  }

  const toSeries = (name: string, buckets: number[]): StackSeries => ({
    name,
    data: buckets.map((ms, i) => [bucketMid(i), Math.round(ms * 1000) / 1000]),
  });

  const series = ranked
    .filter(([op]) => keep.has(op))
    .map(([op]) => toSeries(op, byOp.get(op) as number[]));

  if (hasOther) {
    series.push(toSeries(t("telemetry.traces.stackTraces.otherOps"), otherBuckets));
  }

  return series;
});

// Operation → chart-series color map. The stack-profile chart (TRC10017) colors
// each series by its index in `stackSeries` using SERIES_COLORS; mirror that
// EXACTLY here so the Call Stacks "Span" column tags carry the same per-operation
// color as the chart (same context at a glance). Operations folded into "Other"
// on the chart resolve to the "Other" series color.
const opColorByName = computed<Map<string, string>>(() => {
  const m = new Map<string, string>();
  stackSeries.value.forEach((s, i) => {
    m.set(s.name, SERIES_COLORS[i % SERIES_COLORS.length]);
  });
  return m;
});
const otherOpsLabel = computed(() => t("telemetry.traces.stackTraces.otherOps"));
function colorForOperation(op: string): string {
  return (
    opColorByName.value.get(op) ??
    opColorByName.value.get(otherOpsLabel.value) ??
    SERIES_COLORS[0]
  );
}

// Active data window — the earliest/latest bucket that actually carries stack
// time, so the x-axis FOCUSES on where data exists instead of padding the whole
// (possibly sparse) trace window with empty timeline.
const activeWindow = computed<{ min: number; max: number } | null>(() => {
  let min = Infinity;
  let max = -Infinity;
  for (const s of stackSeries.value) {
    for (const [ts, v] of s.data) {
      if (v > 0) {
        if (ts < min) min = ts;
        if (ts > max) max = ts;
      }
    }
  }
  if (min === Infinity) return null;
  // Pad by half a bucket so the edge bars aren't visually clipped.
  const half =
    stackSeries.value[0]?.data.length > 1
      ? (stackSeries.value[0].data[1][0] - stackSeries.value[0].data[0][0]) / 2
      : 0;
  return { min: min - half, max: max + half };
});

// NOTE: grid / legend / dataZoom / yAxis.name / tooltip are ALL left to TfoChart.
// For a bar-over-TIME chart, omitting the tooltip makes TfoChart inject its
// STANDARD TFO axis tooltip (yyyy-mm-dd hh:mm:ss header + one colored
// `operation: X ms` row per active series) — the canonical TFO-Tooltips look.
// (An item-trigger tooltip here renders an ugly raw "(timestamp, value)" header
// because the TFO item-tooltip variant is built for pie/scatter, not time bars.)
// Hovering a bar still dims the rest of the stack via emphasis.focus:'series'.
// x-axis is clipped to activeWindow so it focuses on where data exists.
// TRC10017 opens in BAR mode by default (the stack-profile flame chart is a
// stacked bar over time). The panel's type-toggle still lets users switch.
const stackChartType = ref<ChartDisplayType>("bar");

const option = computed<EChartsOption>(() => {
  const win = activeWindow.value;
  return {
    xAxis: {
      type: "time" as const,
      ...(win ? { min: win.min, max: win.max } : {}),
    },
    yAxis: { type: "value" as const },
    series: stackSeries.value.map((s, i) => ({
      type: "bar" as const,
      name: s.name,
      data: s.data,
      stack: "stack-profile",
      itemStyle: { color: SERIES_COLORS[i % SERIES_COLORS.length] },
      emphasis: { focus: "series" as const },
    })),
  };
});

// ── 2. Call Stacks (datatable) ───────────────────────────────────────────────

interface StackFrame {
  key: string;
  stackIndex: number;
  stackLabel: string;
  depth: number;
  timestamp: number;
  service: string;
  spanName: string;
  duration: number;
  statusCode: Span["status"]["code"];
  isError: boolean;
}

// Build ordered root-to-leaf call stacks from the real spans.
const frames = computed<StackFrame[]>(() => {
  const spans = props.spans;
  if (!spans.length) return [];

  const byId = new Map<string, Span>();
  for (const span of spans) byId.set(span.spanId, span);

  const hasChild = new Set<string>();
  for (const span of spans) {
    if (span.parentSpanId && byId.has(span.parentSpanId)) {
      hasChild.add(span.parentSpanId);
    }
  }

  // Leaf spans (no in-trace children) — each anchors one call stack.
  const leaves = spans.filter((s) => !hasChild.has(s.spanId));

  const stacks: StackFrame[][] = [];
  let stackIndex = 0;

  for (const leaf of leaves) {
    // Walk up to the root, then reverse to get root → leaf order.
    const chain: Span[] = [];
    const seen = new Set<string>();
    let current: Span | undefined = leaf;
    while (current && !seen.has(current.spanId)) {
      seen.add(current.spanId);
      chain.push(current);
      current = current.parentSpanId ? byId.get(current.parentSpanId) : undefined;
    }
    chain.reverse();

    stackIndex += 1;
    // Informative label: the operation this stack terminates at (its leaf),
    // prefixed by the emitting service — far more useful than "Stack N".
    const leafService = leaf.serviceName || t("common.unknown");
    const stackLabel = `${leafService} · ${leaf.name}`;
    stacks.push(
      chain.map((span, depth) => ({
        key: `${stackIndex}-${span.spanId}`,
        stackIndex,
        stackLabel,
        depth,
        timestamp: span.startTime,
        service: span.serviceName,
        spanName: span.name,
        duration: span.duration,
        statusCode: span.status.code,
        isError: span.status.code === "error",
      })),
    );
  }

  // Sort by STACK (group), never by individual row — the rowSpan merge needs
  // each stack's frames to stay contiguous with the depth-0 anchor FIRST, so we
  // reorder whole stacks and keep root → leaf order inside each. Controlled by
  // the Timestamp / Call Stack column sorters (default: newest stack first).
  const dir = sortState.value.order === "ascend" ? 1 : -1;
  stacks.sort((a, b) => {
    if (sortState.value.key === "stackLabel") {
      return (a[0]?.stackLabel ?? "").localeCompare(b[0]?.stackLabel ?? "") * dir;
    }
    return ((a[0]?.timestamp ?? 0) - (b[0]?.timestamp ?? 0)) * dir;
  });

  return stacks.flat();
});

// Frames of one stack are contiguous (built per stack, root first; stacks sorted
// by time). Group size per stackIndex drives the Timestamp + Call-Stack cell
// MERGE (rowSpan): the depth-0 root row spans the whole group and the covered
// rows return 0 so naive-ui merges them into one cell per related stack.
const stackSizeByIndex = computed<Map<number, number>>(() => {
  const sizes = new Map<number, number>();
  for (const f of frames.value) {
    sizes.set(f.stackIndex, (sizes.get(f.stackIndex) ?? 0) + 1);
  }
  return sizes;
});
const stackRowSpan = (row: StackFrame): number =>
  row.depth === 0 ? (stackSizeByIndex.value.get(row.stackIndex) ?? 1) : 0;

const columns = computed(() => [
  {
    // Snapshot time — MERGED across all rows of a related stack (the root span's
    // start time). Sortable, but CONTROLLED: sorting reorders whole stacks (by
    // root timestamp), never individual rows, so the merge stays contiguous.
    title: t("telemetry.traces.stackTraces.colTime"),
    subtitle: t("telemetry.traces.stackTraces.colTimeSub"),
    key: "timestamp",
    width: 190,
    className: "stack-merged-cell",
    sorter: true,
    sortOrder:
      sortState.value.key === "timestamp" ? sortState.value.order : (false as const),
    rowSpan: stackRowSpan,
    render: (row: StackFrame) => timeCell(row.timestamp),
  },
  {
    // Call Stack label — MERGED across all rows of a related stack. Sortable
    // (CONTROLLED): reorders whole stacks by label (localeCompare), keeping the
    // per-stack cell merge contiguous.
    title: t("telemetry.traces.stackTraces.colStack"),
    subtitle: t("telemetry.traces.stackTraces.colStackSub"),
    key: "stackLabel",
    width: 300,
    // WORD-WRAP (not ellipsis): the merged cell wraps its long "service ·
    // operation" label onto multiple lines. Wrapping is also what keeps the
    // rowSpan merge clean — a nowrap/ellipsis merged cell overflows the column
    // horizontally over its neighbours; a wrapping one never does.
    className: "stack-merged-cell",
    sorter: true,
    sortOrder:
      sortState.value.key === "stackLabel" ? sortState.value.order : (false as const),
    rowSpan: stackRowSpan,
    render: (row: StackFrame) =>
      h("span", { class: "stack-frame stack-frame--group" }, row.stackLabel),
  },
  {
    // Non-sortable: a per-row depth sort would break the rowSpan merge (frames
    // must stay grouped by stack with the depth-0 anchor first).
    title: t("telemetry.traces.stackTraces.colDepth"),
    subtitle: t("telemetry.traces.stackTraces.colDepthSub"),
    key: "depth",
    width: 90,
    unsortable: true,
    render: (row: StackFrame) => h("span", { class: "mono" }, `#${row.depth}`),
  },
  {
    title: t("telemetry.traces.stackTraces.colService"),
    subtitle: t("telemetry.traces.stackTraces.colServiceSub"),
    key: "service",
    width: 200,
    unsortable: true,
    ellipsis: { tooltip: true },
    render: (row: StackFrame) =>
      h(NTag, { size: "small", type: "info", bordered: false }, () => row.service),
  },
  {
    title: t("telemetry.traces.stackTraces.colFrame"),
    subtitle: t("telemetry.traces.stackTraces.colFrameSub"),
    key: "spanName",
    minWidth: 300,
    unsortable: true,
    // Rendered as a COLORED TAG whose color matches the operation's series color
    // in the TRC10017 stack-profile chart — so the Span reads as the same context
    // as the flame layer above. Tag wraps long names + indents by call depth.
    render: (row: StackFrame) => {
      const c = colorForOperation(row.spanName);
      return h(
        NTag,
        {
          size: "small",
          bordered: false,
          color: { color: `${c}22`, textColor: c },
          class: row.isError ? "stack-span-tag stack-span-tag--error" : "stack-span-tag",
          style: { marginLeft: `${row.depth * 14}px` },
        },
        () => row.spanName,
      );
    },
  },
  {
    // Non-sortable: a per-row duration sort would break the rowSpan merge.
    title: t("telemetry.traces.stackTraces.colDuration"),
    subtitle: t("telemetry.traces.stackTraces.colDurationSub"),
    key: "duration",
    width: 130,
    unsortable: true,
    render: (row: StackFrame) => h("span", { class: "mono" }, formatDuration(row.duration)),
  },
  {
    title: t("telemetry.traces.stackTraces.colStatus"),
    subtitle: t("telemetry.traces.stackTraces.colStatusSub"),
    key: "statusCode",
    width: 120,
    unsortable: true,
    render: (row: StackFrame) => {
      const type = row.statusCode === "error" ? "error" : row.statusCode === "ok" ? "success" : "default";
      const label =
        row.statusCode === "error"
          ? t("telemetry.traces.stackTraces.statusError")
          : row.statusCode === "ok"
            ? t("telemetry.traces.stackTraces.statusOk")
            : t("telemetry.traces.stackTraces.statusUnset");
      return h(NTag, { size: "small", type, bordered: false }, () => label);
    },
  },
]);

// Sum of column widths → adaptive scroll-x (scrolls only when it overflows).
// timestamp 190 + stack 300 + depth 90 + service 200 + span 300 + duration 130 + status 120.
const scrollX = 190 + 300 + 90 + 200 + 300 + 130 + 120;

const hasSpans = computed(() => props.spans.length > 0);
</script>

<template>
  <TfoSectionCard
    :title="t('telemetry.traces.stackTraces.title')"
    icon="carbon:chart-stacked"
    class="viz-section viz-section--stacks"
  >
    <template #actions>
      <span
        v-if="frames.length"
        class="tfo-badge is-info"
      >{{ t('telemetry.traces.stackTraces.framesCount', { n: frames.length }) }}</span>
    </template>

    <TfoEmptyState
      v-if="!hasSpans"
      icon="carbon:chart-stacked"
      :title="t('telemetry.traces.stackTraces.emptyTitle')"
      :body="t('telemetry.traces.stackTraces.emptyBody')"
    />
    <template v-else>
      <!-- Chart FIRST: stack profile over time -->
      <TfoChartPanel
        widget-id="TRC10017"
        signal="traces"
        icon="carbon:chart-stacked"
        unit="ms"
        :title="t('telemetry.traces.stackTraces.chartTitle')"
        :subtitle="t('telemetry.traces.stackTraces.chartSubtitle')"
        :description="t('telemetry.traces.stackTraces.description')"
        :option="option"
        :loading="loading"
        v-model:chart-type="stackChartType"
        show-query-bar
        :query-collapsed="true"
      />

      <!-- Table SECOND: ordered root-to-leaf call stacks -->
      <TfoDataTable
        :title="t('telemetry.traces.stackTraces.tableTitle')"
        :subtitle="t('telemetry.traces.stackTraces.tableSubtitle')"
        icon="carbon:code"
        show-count
        :count-label="t('telemetry.traces.stackTraces.framesLabel')"
        :columns="columns"
        :data="frames"
        :row-key="(row: StackFrame) => row.key"
        :single-line="false"
        :paginated="false"
        :max-height="640"
        @update:sorter="onSorterChange"
        searchable
        :search-placeholder="t('telemetry.traces.stackTraces.searchPlaceholder')"
        exportable
        export-filename="trace-stack-traces"
        :scroll-x="scrollX"
      />
    </template>
  </TfoSectionCard>
</template>
