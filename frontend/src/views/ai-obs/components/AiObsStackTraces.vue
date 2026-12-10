<script setup lang="ts">
/**
 * AiObsStackTraces — LLM stack-trace analysis below the flame graph. Adapted
 * from views/telemetry/traces/components/TraceStackTraces.vue.
 *
 *  1. Stack Profile Over Time (TfoChartPanel, widget-id LLM10001) — stacked bar
 *     bucketing each span's active ms by operation ("flame along the time axis").
 *  2. Call Stacks (TfoDataTable, datatableId LLM30003) — ordered root-to-leaf
 *     LLM call stacks derived from the same spans.
 *
 * All derived from the REAL `spans` (same data the flame graph uses) — NO
 * fabrication. Empty span set falls back to TfoEmptyState.
 */
import { computed, h, ref } from "vue";
import { useI18n } from "vue-i18n";
import { NTag } from "naive-ui";
import type { EChartsOption } from "echarts";
import { TfoSectionCard, TfoDataTable, TfoModelLabel, TfoEmptyState, timeCell } from "@/platform";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import type { ChartDisplayType } from "@/platform/components/charts/TfoChartTypeToggle.vue";
import type { Span } from "@/types";
import { formatDuration } from "@/utils/format";
import { SERIES_COLORS } from "@/utils/chartColors";
import { spanProvider, providerColor } from "../aiObsTraceModel";

const { t } = useI18n();

const props = defineProps<{
  spans: Span[];
  loading?: boolean;
}>();

type StackSortKey = "timestamp" | "stackLabel";
type StackSortOrder = "ascend" | "descend";
const sortState = ref<{ key: StackSortKey; order: StackSortOrder }>({
  key: "timestamp",
  order: "descend",
});
function onSorterChange(
  sorter: { columnKey?: string | number; order?: "ascend" | "descend" | false } | null,
): void {
  const key = sorter?.columnKey;
  if (!sorter || !sorter.order || (key !== "timestamp" && key !== "stackLabel")) {
    sortState.value = { key: "timestamp", order: "descend" };
    return;
  }
  sortState.value = { key, order: sorter.order };
}

// ── 1. Stack Profile Over Time (stacked bar) ─────────────────────────────────
const BUCKET_COUNT = 48;
const MAX_STACK_SERIES = 12;

interface StackSeries {
  name: string;
  data: [number, number][];
}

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
  const span0 = windowMs > 0 ? windowMs : 1;
  const bucketWidth = span0 / BUCKET_COUNT;
  const bucketMid = (i: number) => minStart + (i + 0.5) * bucketWidth;

  const byOp = new Map<string, number[]>();
  const totalByOp = new Map<string, number>();

  // Group the Stack Profile by MODEL (serviceName) rather than operation, so a
  // Playground trace (all spans share the op "llm.playground") still yields one
  // series per model — coloured by its official provider brand (see opColorByName).
  for (const span of spans) {
    const op = span.serviceName || t("common.unknown");
    const start = span.startTime;
    const end = span.startTime + span.duration;

    let buckets = byOp.get(op);
    if (!buckets) {
      buckets = new Array<number>(BUCKET_COUNT).fill(0);
      byOp.set(op, buckets);
    }

    const firstIdx = Math.max(0, Math.floor((start - minStart) / bucketWidth));
    const lastIdx = Math.min(BUCKET_COUNT - 1, Math.floor((end - minStart) / bucketWidth));

    for (let i = firstIdx; i <= lastIdx; i += 1) {
      const bucketStart = minStart + i * bucketWidth;
      const bucketEnd = bucketStart + bucketWidth;
      const overlap = Math.min(end, bucketEnd) - Math.max(start, bucketStart);
      if (overlap > 0) {
        buckets[i] += overlap;
        totalByOp.set(op, (totalByOp.get(op) ?? 0) + overlap);
      }
    }
  }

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
    series.push(toSeries(t("aiObs.stackTraces.otherOps"), otherBuckets));
  }

  return series;
});

// Model (series name) → provider type, so each model series can be coloured by
// its official provider brand.
const modelProvider = computed<Map<string, string>>(() => {
  const m = new Map<string, string>();
  for (const s of props.spans) {
    if (!m.has(s.serviceName)) m.set(s.serviceName, spanProvider(s));
  }
  return m;
});
// Series colour = official PROVIDER brand (differentiates providers, consistent
// with flame/waterfall); unknown providers fall back to the distinct SERIES palette.
const opColorByName = computed<Map<string, string>>(() => {
  const m = new Map<string, string>();
  stackSeries.value.forEach((s, i) => {
    const brand = providerColor(modelProvider.value.get(s.name) || "");
    m.set(s.name, brand || SERIES_COLORS[i % SERIES_COLORS.length]);
  });
  return m;
});
// Frame (operation) tag colour — a stable hash of the operation name, independent
// of the provider-coloured series so nested frames stay visually varied.
function colorForOperation(op: string): string {
  let h = 0;
  for (let i = 0; i < op.length; i += 1) h = (h * 31 + op.charCodeAt(i)) | 0;
  return SERIES_COLORS[Math.abs(h) % SERIES_COLORS.length];
}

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
  const half =
    stackSeries.value[0]?.data.length > 1
      ? (stackSeries.value[0].data[1][0] - stackSeries.value[0].data[0][0]) / 2
      : 0;
  return { min: min - half, max: max + half };
});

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
      itemStyle: {
        color: opColorByName.value.get(s.name) || SERIES_COLORS[i % SERIES_COLORS.length],
      },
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
  provider: string;
  spanName: string;
  duration: number;
  statusCode: Span["status"]["code"];
  isError: boolean;
}

const frames = computed<StackFrame[]>(() => {
  const spans = props.spans;
  if (!spans.length) return [];

  const byId = new Map<string, Span>();
  for (const span of spans) byId.set(span.spanId, span);

  const hasChild = new Set<string>();
  for (const span of spans) {
    if (span.parentSpanId && byId.has(span.parentSpanId)) hasChild.add(span.parentSpanId);
  }

  const leaves = spans.filter((s) => !hasChild.has(s.spanId));
  const stacks: StackFrame[][] = [];
  let stackIndex = 0;

  for (const leaf of leaves) {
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
        provider: String(span.attributes?.["llm.provider"] || ""),
        spanName: span.name,
        duration: span.duration,
        statusCode: span.status.code,
        isError: span.status.code === "error",
      })),
    );
  }

  const dir = sortState.value.order === "ascend" ? 1 : -1;
  stacks.sort((a, b) => {
    if (sortState.value.key === "stackLabel") {
      return (a[0]?.stackLabel ?? "").localeCompare(b[0]?.stackLabel ?? "") * dir;
    }
    return ((a[0]?.timestamp ?? 0) - (b[0]?.timestamp ?? 0)) * dir;
  });

  return stacks.flat();
});

const stackSizeByIndex = computed<Map<number, number>>(() => {
  const sizes = new Map<number, number>();
  for (const f of frames.value) sizes.set(f.stackIndex, (sizes.get(f.stackIndex) ?? 0) + 1);
  return sizes;
});
const stackRowSpan = (row: StackFrame): number =>
  row.depth === 0 ? (stackSizeByIndex.value.get(row.stackIndex) ?? 1) : 0;

const columns = computed(() => [
  {
    title: t("aiObs.stackTraces.colTime"),
    subtitle: t("aiObs.stackTraces.colTimeSub"),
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
    title: t("aiObs.stackTraces.colStack"),
    subtitle: t("aiObs.stackTraces.colStackSub"),
    key: "stackLabel",
    width: 300,
    className: "stack-merged-cell",
    sorter: true,
    sortOrder:
      sortState.value.key === "stackLabel" ? sortState.value.order : (false as const),
    rowSpan: stackRowSpan,
    render: (row: StackFrame) =>
      h("span", { class: "stack-frame stack-frame--group" }, row.stackLabel),
  },
  {
    title: t("aiObs.stackTraces.colDepth"),
    subtitle: t("aiObs.stackTraces.colDepthSub"),
    key: "depth",
    width: 90,
    unsortable: true,
    render: (row: StackFrame) => h("span", { class: "mono" }, `#${row.depth}`),
  },
  {
    title: t("aiObs.stackTraces.colModel"),
    subtitle: t("aiObs.stackTraces.colModelSub"),
    key: "service",
    width: 220,
    unsortable: true,
    ellipsis: { tooltip: true },
    render: (row: StackFrame) =>
      h(TfoModelLabel, { model: row.service, provider: row.provider }),
  },
  {
    title: t("aiObs.stackTraces.colFrame"),
    subtitle: t("aiObs.stackTraces.colFrameSub"),
    key: "spanName",
    minWidth: 300,
    unsortable: true,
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
    title: t("aiObs.stackTraces.colDuration"),
    subtitle: t("aiObs.stackTraces.colDurationSub"),
    key: "duration",
    width: 130,
    unsortable: true,
    render: (row: StackFrame) => h("span", { class: "mono" }, formatDuration(row.duration)),
  },
  {
    title: t("aiObs.stackTraces.colStatus"),
    subtitle: t("aiObs.stackTraces.colStatusSub"),
    key: "statusCode",
    width: 120,
    unsortable: true,
    render: (row: StackFrame) => {
      const type =
        row.statusCode === "error" ? "error" : row.statusCode === "ok" ? "success" : "default";
      const label =
        row.statusCode === "error"
          ? t("aiObs.stackTraces.statusError")
          : row.statusCode === "ok"
            ? t("aiObs.stackTraces.statusOk")
            : t("aiObs.stackTraces.statusUnset");
      return h(NTag, { size: "small", type, bordered: false }, () => label);
    },
  },
]);

const scrollX = 190 + 300 + 90 + 200 + 300 + 130 + 120;
const hasSpans = computed(() => props.spans.length > 0);
</script>

<template>
  <TfoSectionCard
    :title="t('aiObs.stackTraces.title')"
    icon="carbon:chart-stacked"
    class="viz-section viz-section--stacks"
  >
    <template #actions>
      <span v-if="frames.length" class="tfo-badge is-info">{{
        t("aiObs.stackTraces.framesCount", { n: frames.length })
      }}</span>
    </template>

    <TfoChartPanel
        widget-id="LLM10001"
        signal="traces"
        icon="carbon:chart-stacked"
        unit="ms"
        :title="t('aiObs.stackTraces.chartTitle')"
        :subtitle="t('aiObs.stackTraces.chartSubtitle')"
        :description="t('aiObs.stackTraces.description')"
        :option="option"
        :loading="props.loading"
        v-model:chart-type="stackChartType"
        show-query-bar
        :query-collapsed="true"
      />

      <TfoDataTable
        :title="t('aiObs.stackTraces.tableTitle')"
        :subtitle="t('aiObs.stackTraces.tableSubtitle')"
        icon="carbon:code"
        show-count
        :count-label="t('aiObs.stackTraces.framesLabel')"
        :columns="columns"
        :data="frames"
        :row-key="(row: StackFrame) => row.key"
        :single-line="false"
        :paginated="false"
        :max-height="640"
        searchable
        :search-placeholder="t('aiObs.stackTraces.searchPlaceholder')"
        exportable
        export-filename="ai-obs-stack-traces"
        :scroll-x="scrollX"
        @update:sorter="onSorterChange"
      />
  </TfoSectionCard>
</template>
