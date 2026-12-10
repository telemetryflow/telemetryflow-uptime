import { computeFingerprint, normalizeMessage, FINGERPRINT_VERSION } from "../fingerprint";
import { ParsedFrame } from "../types";

const frame = (over: Partial<ParsedFrame>): ParsedFrame => ({
  module: "",
  function: "submit",
  filename: "/app/src/order.js",
  lineno: 42,
  colno: 5,
  in_app: true,
  ...over,
});

describe("computeFingerprint (spec §5.5)", () => {
  it("produces a 40-hex key (matches FixedString(40)/char(40)) + version", () => {
    const r = computeFingerprint("TypeError", "boom", [frame({})]);
    expect(r.fingerprint).toMatch(/^[0-9a-f]{40}$/);
    expect(r.version).toBe(FINGERPRINT_VERSION);
  });

  it("is stable across line-number drift (groups the same bug across releases)", () => {
    const a = computeFingerprint("TypeError", "boom", [frame({ lineno: 42 })]);
    const b = computeFingerprint("TypeError", "boom", [frame({ lineno: 77, colno: 9 })]);
    expect(a.fingerprint).toBe(b.fingerprint);
  });

  it("ignores vendor frames when in-app frames exist", () => {
    const withVendor = computeFingerprint("TypeError", "boom", [
      frame({ in_app: true }),
      frame({ function: "handler", filename: "/node_modules/x.js", in_app: false }),
    ]);
    const withoutVendor = computeFingerprint("TypeError", "boom", [frame({ in_app: true })]);
    expect(withVendor.fingerprint).toBe(withoutVendor.fingerprint);
  });

  it("distinguishes different exception types", () => {
    const a = computeFingerprint("TypeError", "boom", [frame({})]);
    const b = computeFingerprint("RangeError", "boom", [frame({})]);
    expect(a.fingerprint).not.toBe(b.fingerprint);
  });

  it("falls back to type + normalized message when there are no frames", () => {
    const a = computeFingerprint("NotFound", "User 42 not found", []);
    const b = computeFingerprint("NotFound", "User 99 not found", []);
    expect(a.fingerprint).toBe(b.fingerprint); // digits normalized
  });

  it("normalizeMessage collapses volatile tokens", () => {
    expect(normalizeMessage("User 42 at 0xDEADBEEF id 'abc'")).toBe(
      "User <n> at <hex> id <str>",
    );
    expect(
      normalizeMessage("uuid 550e8400-e29b-41d4-a716-446655440000 failed"),
    ).toBe("uuid <uuid> failed");
  });

  it("uses the top frames when none are in-app", () => {
    const a = computeFingerprint("E", "m", [frame({ in_app: false })]);
    expect(a.fingerprint).toMatch(/^[0-9a-f]{40}$/);
  });
});
