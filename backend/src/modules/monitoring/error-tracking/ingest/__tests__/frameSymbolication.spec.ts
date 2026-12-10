import {
  looksLikeJs,
  parsedToMinified,
  applySymbolication,
} from "../frameSymbolication";
import { ParsedFrame } from "../types";
import { SymbolicatedFrame } from "../../symbolication/JsSymbolicatorService";

const frame = (over: Partial<ParsedFrame> = {}): ParsedFrame => ({
  module: "app",
  function: "a",
  filename: "/dist/main.min.js",
  lineno: 1,
  colno: 100,
  in_app: true,
  ...over,
});

describe("looksLikeJs", () => {
  it("true when a frame filename is a JS/TS source", () => {
    expect(looksLikeJs([frame({ filename: "/dist/app.min.js" })], "")).toBe(true);
    expect(looksLikeJs([frame({ filename: "/src/x.tsx" })], "")).toBe(true);
    expect(looksLikeJs([frame({ filename: "/a.mjs?v=2" })], "")).toBe(true);
  });

  it("true when the SDK name is JS-ish even if filenames are opaque", () => {
    expect(looksLikeJs([frame({ filename: "<anonymous>" })], "sentry.javascript.react")).toBe(true);
    expect(looksLikeJs([frame({ filename: "bundle" })], "opentelemetry-node")).toBe(true);
  });

  it("false for non-JS languages (no source-map should be applied)", () => {
    expect(looksLikeJs([frame({ filename: "app/models/user.py" })], "sentry.python")).toBe(false);
    expect(looksLikeJs([frame({ filename: "Main.java" })], "sentry.java")).toBe(false);
    expect(looksLikeJs([frame({ filename: "main.go" })], "otel-go")).toBe(false);
  });

  it("false for an empty frame set and empty sdk", () => {
    expect(looksLikeJs([], "")).toBe(false);
  });
});

describe("parsedToMinified", () => {
  it("maps in_app → inApp and keeps positions", () => {
    const out = parsedToMinified([frame({ in_app: false, lineno: 5, colno: 9 })]);
    expect(out[0]).toEqual({
      filename: "/dist/main.min.js",
      function: "a",
      lineno: 5,
      colno: 9,
      inApp: false,
    });
  });
});

describe("applySymbolication", () => {
  const sym = (over: Partial<SymbolicatedFrame>): SymbolicatedFrame => ({
    filename: "/dist/main.min.js",
    function: "a",
    lineno: 1,
    colno: 100,
    inApp: true,
    origFilename: null,
    origLineno: null,
    origColno: null,
    origFunction: null,
    symbolicated: false,
    ...over,
  });

  it("replaces position + function with original source for resolved frames", () => {
    const original = [frame()];
    const resolved = [
      sym({
        symbolicated: true,
        origFilename: "src/components/Hero.tsx",
        origLineno: 42,
        origColno: 7,
        origFunction: "renderHero",
      }),
    ];
    const out = applySymbolication(original, resolved);
    expect(out[0]).toEqual({
      module: "app",
      function: "renderHero",
      filename: "src/components/Hero.tsx",
      lineno: 42,
      colno: 7,
      in_app: true,
    });
  });

  it("preserves module + in_app from the original, not the minified frame", () => {
    const original = [frame({ module: "checkout", in_app: false })];
    const resolved = [
      sym({ symbolicated: true, origFilename: "s.ts", origLineno: 2, origColno: 0 }),
    ];
    const out = applySymbolication(original, resolved);
    expect(out[0].module).toBe("checkout");
    expect(out[0].in_app).toBe(false);
  });

  it("returns unresolved frames byte-for-byte unchanged", () => {
    const original = [frame({ filename: "/dist/a.js", lineno: 3, colno: 4 })];
    const out = applySymbolication(original, [sym({ symbolicated: false })]);
    expect(out[0]).toEqual(original[0]);
  });

  it("falls back to originals on a length mismatch (defensive)", () => {
    const original = [frame(), frame({ function: "b" })];
    const out = applySymbolication(original, [sym({ symbolicated: true })]);
    expect(out).toBe(original);
  });
});
