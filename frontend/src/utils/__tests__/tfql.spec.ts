/**
 * Unit tests for TFQL helpers — regression coverage for the Logs "View Logs"
 * jump bugs:
 *   Bug 1 — an unquoted hyphenated value (resource.host.name:tfo-master-01)
 *           crashes the backend TFQL lexer (no bare `-` token) → no data.
 *           formatTfqlValue MUST quote it.
 *   Bug 2 — a structured field:value term leaked into bodyQuery, which the
 *           logs store applied as a client-side free-text filter and wrongly
 *           emptied the datatable while histogram/stats still showed hits.
 *           parseTfqlToStructuredFilters MUST NOT push it into bodyQuery.
 */

import { describe, it, expect } from "vitest";
import {
  formatTfqlValue,
  buildTfqlTerm,
  buildTfqlFromUrlParams,
  parseTfqlToStructuredFilters,
} from "../tfql";

describe("formatTfqlValue", () => {
  it("leaves bare-safe tokens unquoted (letters, digits, _, ., *)", () => {
    expect(formatTfqlValue("info")).toBe("info");
    expect(formatTfqlValue("my_service")).toBe("my_service");
    expect(formatTfqlValue("v1.2.3")).toBe("v1.2.3");
    expect(formatTfqlValue("web*")).toBe("web*"); // wildcard preserved
  });

  it("quotes hyphenated identifiers (Bug 1 — bare `-` breaks the lexer)", () => {
    expect(formatTfqlValue("tfo-master-01")).toBe('"tfo-master-01"');
    expect(buildTfqlTerm("resource.host.name", "tfo-master-01")).toBe(
      'resource.host.name:"tfo-master-01"',
    );
  });

  it("quotes spaces, slashes, colons and other special chars", () => {
    expect(formatTfqlValue("api gateway")).toBe('"api gateway"');
    expect(formatTfqlValue("a/b")).toBe('"a/b"');
    expect(formatTfqlValue("10.0.0.1:8080")).toBe('"10.0.0.1:8080"');
  });

  it("escapes embedded quotes and backslashes so the lexer reads them back", () => {
    expect(formatTfqlValue('he said "hi"')).toBe('"he said \\"hi\\""');
    expect(formatTfqlValue("a\\b-c")).toBe('"a\\\\b-c"');
  });
});

describe("buildTfqlFromUrlParams — vm/host → quoted term (Bug 1)", () => {
  it("produces a quoted resource.host.name term for a hyphenated vm name", () => {
    expect(buildTfqlFromUrlParams({ vm: "tfo-master-01" })).toBe(
      'resource.host.name:"tfo-master-01"',
    );
  });

  it("passes a raw `q` param through verbatim", () => {
    const q = 'resource.host.name:"tfo-master-01" OR service:"api"';
    expect(buildTfqlFromUrlParams({ q })).toBe(q);
  });
});

describe("parseTfqlToStructuredFilters — no structured-term bodyQuery leak (Bug 2)", () => {
  it("does NOT push resource.host.name into bodyQuery", () => {
    const result = parseTfqlToStructuredFilters(
      'resource.host.name:"tfo-master-01"',
    );
    expect(result.bodyQuery).toBeUndefined();
  });

  it("does NOT push k8s/attribute field:value terms into bodyQuery", () => {
    const result = parseTfqlToStructuredFilters(
      'resource.k8s.pod.name:"web-abc-123"',
    );
    expect(result.bodyQuery).toBeUndefined();
  });

  it("still extracts service/severity/source as structured arrays", () => {
    const result = parseTfqlToStructuredFilters(
      "service:api AND level:error AND source:otel",
    );
    expect(result.serviceName).toEqual(["api"]);
    expect(result.severity).toEqual(["error"]);
    expect(result.source).toEqual(["otel"]);
    expect(result.bodyQuery).toBeUndefined();
  });

  it("keeps genuine free text and explicit body:/message: terms as bodyQuery", () => {
    expect(parseTfqlToStructuredFilters("timeout").bodyQuery).toBe("timeout");
    expect(
      parseTfqlToStructuredFilters("body:*connection refused*").bodyQuery,
    ).toBe("connection refused");
    expect(parseTfqlToStructuredFilters("message:*oom*").bodyQuery).toBe("oom");
  });

  it("drops the structured term but keeps the free-text when mixed", () => {
    const result = parseTfqlToStructuredFilters(
      'resource.host.name:"tfo-master-01" AND timeout',
    );
    expect(result.bodyQuery).toBe("timeout");
  });
});
