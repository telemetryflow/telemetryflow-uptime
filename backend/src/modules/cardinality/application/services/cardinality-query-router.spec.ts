/**
 * Cardinality Wave 5 — flag-gated query-router unit tests (pure).
 * Focus: OFF = zero behavior change; ON = T3/T4 predicates rewritten.
 */
import {
  rewritePredicates,
  parseFlag,
  type QueryPredicate,
  type ColumnTierMapping,
} from "./cardinality-query-router";

describe("cardinality-query-router", () => {
  const predicates: QueryPredicate[] = [
    { columnName: "service_name", operator: "=", paramName: "p_svc" },
    { columnName: "http_url", operator: "IN", paramName: "p_url" },
  ];
  const mappings: ColumnTierMapping[] = [
    { columnName: "service_name", tier: "T3", routedExpression: "service_facet" },
    { columnName: "http_url", tier: "T4", routedExpression: "simpleJSONExtractString(payload, 'url')" },
  ];

  it("parses flag values", () => {
    expect(parseFlag(true)).toBe(true);
    expect(parseFlag("true")).toBe(true);
    expect(parseFlag("1")).toBe(true);
    expect(parseFlag("on")).toBe(true);
    expect(parseFlag(false)).toBe(false);
    expect(parseFlag("0")).toBe(false);
    expect(parseFlag(undefined)).toBe(false);
    expect(parseFlag("")).toBe(false);
  });

  it("is a pass-through when disabled (zero behavior change)", () => {
    const result = rewritePredicates(predicates, mappings, false);
    expect(result.enabled).toBe(false);
    expect(result.rewrittenCount).toBe(0);
    expect(result.predicates.every((p) => !p.rewritten)).toBe(true);
    expect(result.predicates[0].expression).toBe("service_name");
    expect(result.predicates[1].expression).toBe("http_url");
    // params are preserved (values always bound, never inlined)
    expect(result.predicates[0].paramName).toBe("p_svc");
  });

  it("rewrites T3/T4 predicates when enabled", () => {
    const result = rewritePredicates(predicates, mappings, true);
    expect(result.enabled).toBe(true);
    expect(result.rewrittenCount).toBe(2);
    expect(result.predicates[0].expression).toBe("service_facet");
    expect(result.predicates[0].rewritten).toBe(true);
    expect(result.predicates[1].expression).toContain("simpleJSONExtractString");
    // operator + param placeholder preserved
    expect(result.predicates[1].operator).toBe("IN");
    expect(result.predicates[1].paramName).toBe("p_url");
  });

  it("leaves non-routable tiers and unmapped columns untouched even when enabled", () => {
    const mixed: ColumnTierMapping[] = [
      { columnName: "service_name", tier: "T1", routedExpression: "x" }, // key tier — not routable
      { columnName: "http_url", tier: "T4", routedExpression: null }, // no target
    ];
    const result = rewritePredicates(predicates, mixed, true);
    expect(result.rewrittenCount).toBe(0);
    expect(result.predicates[0].expression).toBe("service_name");
    expect(result.predicates[1].expression).toBe("http_url");
  });
});
