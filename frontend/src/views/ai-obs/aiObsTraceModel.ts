/**
 * aiObsTraceModel — pure transforms shared by the AI-Obs flame page and the
 * AI-Obs trace detail page.
 *
 * Maps the generic `Span[]` (from `llmSpanToSpan`) into the structures the
 * reusable APM viz components consume:
 *   - buildAggTree + buildFlameLevels → `AggFlameNode[][]` for TfoTraceFlamegraph
 *   - buildWaterfallTree + flattenWaterfall + makeAggPosition → `FlatAggNode[]`
 *     for TfoTraceWaterfall
 *
 * "service" = LLM model (serviceName). The flame logic mirrors the former inline
 * implementation in useAiObsFlame.ts; the waterfall logic mirrors
 * views/telemetry/traces/useTraceDetail.ts (aggregated by model::operation).
 * Keeping these as pure functions lets both pages reuse them without duplication.
 */
import type { Span, AggWaterfallNode, FlatAggNode, AggFlameNode } from "@/types";
import { PROVIDER_TYPES, type ProviderType } from "@/types/llm";

/** Distinct saturated palette (no red — reserved for errors), matching APM. */
export const MODEL_COLORS = [
  "#3b82f6", "#22c55e", "#f59e0b", "#a855f7", "#06b6d4",
  "#f97316", "#ec4899", "#14b8a6", "#6366f1", "#84cc16",
  "#0ea5e9", "#d946ef", "#eab308", "#10b981", "#8b5cf6",
];

export const ERROR_COLOR = "#ef4444";

/** Sort spans by start time ascending (stable copy). */
export function sortSpans(spans: Span[]): Span[] {
  return [...spans].sort((a, b) => a.startTime - b.startTime);
}

/** Distinct model names in start-time order. */
export function modelsOf(sortedSpans: Span[]): string[] {
  return [...new Set(sortedSpans.map((s) => s.serviceName))];
}

/** Trace window: earliest start + overall duration (ms). */
export function traceWindow(sortedSpans: Span[]): { start: number; duration: number } {
  if (!sortedSpans.length) return { start: 0, duration: 0 };
  const start = Math.min(...sortedSpans.map((s) => s.startTime));
  const end = Math.max(...sortedSpans.map((s) => s.endTime));
  return { start, duration: Math.max(0, end - start) };
}

/** Provider type key for a span (from the OTel attribute `llm.provider`). */
export function spanProvider(span: Span): string {
  return String(span.attributes?.["llm.provider"] ?? "");
}

/** Official provider brand color, or "" when the provider is unknown. */
export function providerColor(provider: string): string {
  return PROVIDER_TYPES[provider as ProviderType]?.color || "";
}

// Infer provider from a model id (for rows with no provider field). Shared util
// so non-ai-obs surfaces (e.g. RCA "LLM that produced it") can reuse it too.
export { providerFromModel } from "@/utils/modelProvider";

/**
 * Span color — by OFFICIAL PROVIDER brand color so every view (flame, waterfall,
 * stack profile) differentiates providers consistently (anthropic / google / …).
 * Error spans are always red; unknown providers fall back to a distinct per-model
 * color so models without a provider attribute are still visually separable.
 */
export function makeSpanColor(models: string[]): (span: Span) => string {
  return (span: Span): string => {
    if (span.status.code === "error") return ERROR_COLOR;
    const brand = providerColor(spanProvider(span));
    if (brand) return brand;
    const idx = models.indexOf(span.serviceName);
    return MODEL_COLORS[(idx < 0 ? 0 : idx) % MODEL_COLORS.length];
  };
}

/** Map spanId → its direct child spans (only edges whose parent is in-set). */
export function childrenMap(sortedSpans: Span[]): Map<string, Span[]> {
  const map = new Map<string, Span[]>();
  const ids = new Set(sortedSpans.map((s) => s.spanId));
  for (const s of sortedSpans) {
    if (s.parentSpanId && ids.has(s.parentSpanId)) {
      const arr = map.get(s.parentSpanId) || [];
      arr.push(s);
      map.set(s.parentSpanId, arr);
    }
  }
  return map;
}

// ── Flame aggregation (model::operation, with self-time) ─────────────────────

interface FlameAggNode {
  id: string;
  serviceName: string;
  operationName: string;
  spans: Span[];
  children: FlameAggNode[];
  count: number;
  totalDuration: number;
  earliestStart: number;
  latestEnd: number;
}

export function buildFlameAggTree(sortedSpans: Span[]): FlameAggNode[] {
  if (!sortedSpans.length) return [];
  const kids = childrenMap(sortedSpans);
  const ids = new Set(sortedSpans.map((s) => s.spanId));
  const roots = sortedSpans.filter((s) => !s.parentSpanId || !ids.has(s.parentSpanId));

  function build(list: Span[], depth: number, parentPath: string): FlameAggNode[] {
    if (!list.length || depth > 50) return [];
    const groups = new Map<string, Span[]>();
    const order: string[] = [];
    for (const s of list) {
      const key = `${s.serviceName}::${s.name}`;
      if (!groups.has(key)) {
        groups.set(key, []);
        order.push(key);
      }
      groups.get(key)!.push(s);
    }
    const nodes: FlameAggNode[] = [];
    for (const key of order) {
      const g = groups.get(key)!;
      const total = g.reduce((a, s) => a + s.duration, 0);
      const nodeId = `${parentPath}/${key}`;
      const childSpans: Span[] = [];
      for (const s of g) childSpans.push(...(kids.get(s.spanId) || []));
      const children = build(childSpans, depth + 1, nodeId);
      let earliest = Math.min(...g.map((s) => s.startTime));
      let latest = Math.max(...g.map((s) => s.startTime + s.duration));
      for (const c of children) {
        earliest = Math.min(earliest, c.earliestStart);
        latest = Math.max(latest, c.latestEnd);
      }
      nodes.push({
        id: nodeId,
        serviceName: g[0].serviceName,
        operationName: g[0].name,
        spans: g,
        children,
        count: g.length,
        totalDuration: total,
        earliestStart: earliest,
        latestEnd: latest,
      });
    }
    nodes.sort((a, b) => a.earliestStart - b.earliestStart);
    return nodes;
  }

  return build(roots, 0, "root");
}

export function buildFlameLevels(aggTree: FlameAggNode[]): AggFlameNode[][] {
  if (!aggTree.length) return [];
  const result: AggFlameNode[][] = [];

  function processLevel(
    nodes: FlameAggNode[],
    parentLeft: number,
    parentWidth: number,
    parentNode: FlameAggNode | null,
    depth: number,
  ) {
    while (result.length <= depth) result.push([]);
    const childrenSum = nodes.reduce((s, n) => s + n.totalDuration, 0);
    const parentTotal = parentNode ? parentNode.totalDuration : childrenSum;
    const denom = Math.max(parentTotal, childrenSum, 1);
    const hasSelf = !!parentNode && parentTotal > childrenSum;
    const selfDur = hasSelf ? parentTotal - childrenSum : 0;

    const items = nodes.map((n) => ({
      pct: (n.totalDuration / denom) * 100,
      rawWidth: (n.totalDuration / denom) * parentWidth,
    }));
    if (hasSelf) {
      items.push({ pct: (selfDur / denom) * 100, rawWidth: (selfDur / denom) * parentWidth });
    }

    const minBarWidth = 0.3;
    let widths = items.map((it) => Math.max(minBarWidth, it.rawWidth));
    const totalWidth = widths.reduce((s, w) => s + w, 0);
    if (totalWidth > parentWidth) {
      const scale = parentWidth / totalWidth;
      widths = widths.map((w) => w * scale);
    }

    let left = parentLeft;
    for (let i = 0; i < nodes.length; i += 1) {
      const node = nodes[i];
      const width = widths[i];
      const childTotal = node.children.reduce((s, c) => s + c.totalDuration, 0);
      result[depth].push({
        id: node.id,
        serviceName: node.serviceName,
        operationName: node.operationName,
        count: node.count,
        totalDuration: node.totalDuration,
        selfTime: Math.max(0, node.totalDuration - childTotal),
        percentage: items[i].pct,
        left,
        width,
        representativeSpan: node.spans[0],
      });
      if (node.children.length > 0) {
        processLevel(node.children, left, width, node, depth + 1);
      }
      left += width;
    }

    if (hasSelf && parentNode) {
      const selfWidth = widths[nodes.length];
      result[depth].push({
        id: `${parentNode.id}-self`,
        serviceName: parentNode.serviceName,
        operationName: parentNode.operationName,
        count: parentNode.count,
        totalDuration: selfDur,
        selfTime: selfDur,
        percentage: items[nodes.length].pct,
        left,
        width: selfWidth,
        representativeSpan: parentNode.spans[0],
        isSelfTime: true,
      });
    }
  }

  processLevel(aggTree, 0, 100, null, 0);
  return result;
}

// ── Waterfall aggregation (model::operation tree) ────────────────────────────

export function buildWaterfallTree(sortedSpans: Span[]): AggWaterfallNode[] {
  if (!sortedSpans.length) return [];
  const kids = childrenMap(sortedSpans);
  const spanIdSet = new Set(sortedSpans.map((s) => s.spanId));
  const rootSpans = sortedSpans.filter(
    (s) => !s.parentSpanId || !spanIdSet.has(s.parentSpanId),
  );

  function buildLevel(spans: Span[], depth: number, parentPath: string): AggWaterfallNode[] {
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
      const errors = groupSpans.filter((s) => s.status.code === "error").length;
      const nodeId = `${parentPath}/${key}`;

      const allChildren: Span[] = [];
      for (const span of groupSpans) {
        allChildren.push(...(kids.get(span.spanId) || []));
      }
      const children = buildLevel(allChildren, depth + 1, nodeId);

      let earliestStart = Math.min(...groupSpans.map((s) => s.startTime));
      let latestEnd = Math.max(...groupSpans.map((s) => s.startTime + s.duration));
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
}

export function flattenWaterfall(
  tree: AggWaterfallNode[],
  expanded: Set<string>,
): FlatAggNode[] {
  const result: FlatAggNode[] = [];
  function flatten(nodes: AggWaterfallNode[]) {
    for (const node of nodes) {
      const isExpanded = expanded.has(node.id);
      result.push({ ...node, isExpanded });
      if (isExpanded && node.children.length > 0) flatten(node.children);
    }
  }
  flatten(tree);
  return result;
}

/** All node ids in a waterfall tree (for expand-all). */
export function allWaterfallNodeIds(tree: AggWaterfallNode[]): Set<string> {
  const ids = new Set<string>();
  function collect(nodes: AggWaterfallNode[]) {
    for (const node of nodes) {
      ids.add(node.id);
      collect(node.children);
    }
  }
  collect(tree);
  return ids;
}

/** Timeline position of an aggregated node relative to the trace window. */
export function makeAggPosition(traceStart: number, traceDuration: number) {
  return (node: AggWaterfallNode): { left: string; width: string } => {
    const denom = traceDuration || 1;
    const off = ((node.earliestStart - traceStart) / denom) * 100;
    const width = ((node.latestEnd - node.earliestStart) / denom) * 100;
    return {
      left: `${Math.max(0, off)}%`,
      width: `${Math.max(0.5, width)}%`,
    };
  };
}
