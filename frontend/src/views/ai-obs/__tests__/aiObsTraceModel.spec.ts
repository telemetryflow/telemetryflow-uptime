import { describe, it, expect } from "vitest";
import type { Span } from "@/types";
import {
  sortSpans,
  modelsOf,
  traceWindow,
  makeSpanColor,
  buildWaterfallTree,
  flattenWaterfall,
  allWaterfallNodeIds,
  makeAggPosition,
  buildFlameAggTree,
  buildFlameLevels,
  ERROR_COLOR,
  MODEL_COLORS,
} from "../aiObsTraceModel";

function span(partial: Partial<Span> & { spanId: string; serviceName: string }): Span {
  return {
    traceId: "t1",
    parentSpanId: undefined,
    name: "llm.chat",
    kind: "internal",
    startTime: 0,
    endTime: 100,
    duration: 100,
    status: { code: "ok" },
    attributes: {},
    events: [],
    links: [],
    resource: {},
    ...partial,
  } as Span;
}

// A Playground-shaped trace: 3 sibling model spans under one trace, no parent.
const playgroundSpans: Span[] = [
  span({ spanId: "a", serviceName: "claude-opus", startTime: 10, endTime: 310, duration: 300 }),
  span({ spanId: "b", serviceName: "gpt-4o", startTime: 10, endTime: 160, duration: 150 }),
  span({ spanId: "c", serviceName: "gemini", startTime: 10, endTime: 60, duration: 50, status: { code: "error" } }),
];

describe("aiObsTraceModel", () => {
  it("sortSpans orders by startTime ascending", () => {
    const out = sortSpans([
      span({ spanId: "x", serviceName: "m", startTime: 50 }),
      span({ spanId: "y", serviceName: "m", startTime: 5 }),
    ]);
    expect(out.map((s) => s.spanId)).toEqual(["y", "x"]);
  });

  it("traceWindow returns earliest start + overall duration", () => {
    const w = traceWindow(sortSpans(playgroundSpans));
    expect(w.start).toBe(10);
    expect(w.duration).toBe(300); // max end 310 - start 10
  });

  it("modelsOf returns distinct models", () => {
    expect(modelsOf(playgroundSpans)).toEqual(["claude-opus", "gpt-4o", "gemini"]);
  });

  it("makeSpanColor: error spans are red, others cycle the palette", () => {
    const color = makeSpanColor(modelsOf(playgroundSpans));
    expect(color(playgroundSpans[2])).toBe(ERROR_COLOR); // gemini errored
    expect(color(playgroundSpans[0])).toBe(MODEL_COLORS[0]);
    expect(color(playgroundSpans[1])).toBe(MODEL_COLORS[1]);
  });

  it("buildWaterfallTree: flat sibling spans become N root nodes", () => {
    const tree = buildWaterfallTree(sortSpans(playgroundSpans));
    expect(tree).toHaveLength(3);
    expect(tree.every((n) => n.children.length === 0)).toBe(true);
    expect(tree.every((n) => n.depth === 0)).toBe(true);
    const errNode = tree.find((n) => n.serviceName === "gemini");
    expect(errNode?.errorCount).toBe(1);
  });

  it("buildWaterfallTree: nested spans nest under their parent model::op", () => {
    const nested: Span[] = [
      span({ spanId: "root", serviceName: "agent", name: "agent.run", startTime: 0, endTime: 300, duration: 300 }),
      span({ spanId: "child", parentSpanId: "root", serviceName: "claude", name: "llm.chat", startTime: 10, endTime: 120, duration: 110 }),
    ];
    const tree = buildWaterfallTree(sortSpans(nested));
    expect(tree).toHaveLength(1);
    expect(tree[0].serviceName).toBe("agent");
    expect(tree[0].children).toHaveLength(1);
    expect(tree[0].children[0].serviceName).toBe("claude");
  });

  it("flattenWaterfall hides children of collapsed nodes", () => {
    const nested: Span[] = [
      span({ spanId: "root", serviceName: "agent", name: "agent.run", startTime: 0, endTime: 300, duration: 300 }),
      span({ spanId: "child", parentSpanId: "root", serviceName: "claude", name: "llm.chat", startTime: 10, endTime: 120, duration: 110 }),
    ];
    const tree = buildWaterfallTree(sortSpans(nested));
    const collapsed = flattenWaterfall(tree, new Set());
    expect(collapsed).toHaveLength(1); // only root visible
    const expanded = flattenWaterfall(tree, allWaterfallNodeIds(tree));
    expect(expanded).toHaveLength(2); // root + child both visible
    expect(expanded[0].isExpanded).toBe(true); // root expanded → child shown
    expect(expanded[1].serviceName).toBe("claude"); // child node present
  });

  it("makeAggPosition maps node window to percentage left/width", () => {
    const tree = buildWaterfallTree(sortSpans(playgroundSpans));
    const pos = makeAggPosition(10, 300);
    const opus = tree.find((n) => n.serviceName === "claude-opus")!;
    const p = pos(opus);
    expect(p.left).toBe("0%"); // starts at trace start
    expect(p.width).toBe("100%"); // spans full 300ms window
  });

  it("buildFlameLevels produces a non-empty level-0 for sibling spans", () => {
    const levels = buildFlameLevels(buildFlameAggTree(sortSpans(playgroundSpans)));
    expect(levels.length).toBeGreaterThanOrEqual(1);
    expect(levels[0].length).toBe(3); // one flame cell per model
  });

  it("handles empty spans without throwing", () => {
    expect(buildWaterfallTree([])).toEqual([]);
    expect(buildFlameLevels(buildFlameAggTree([]))).toEqual([]);
    expect(traceWindow([])).toEqual({ start: 0, duration: 0 });
  });
});
