import {
  buildNativeErrorEvent,
  deriveTitle,
  deriveCulprit,
} from "../errorEventBuilder";
import { createHash } from "crypto";
import { RawException } from "../types";

const raw: RawException = {
  type: "TypeError",
  message: "failed for jane@example.com at 10.0.0.1",
  stacktrace: [
    "    at submit (/app/src/order.js:42:15)",
    "    at /app/node_modules/x/index.js:1:1",
  ].join("\n"),
  language: "javascript",
  handled: false,
  level: "error",
  timestamp: "2026-11-21T00:00:00.000Z",
  service: "checkout",
  environment: "production",
  release: "1.4.2",
  commitSha: "abc123",
  traceId: "a".repeat(32),
  spanId: "b".repeat(16),
  transaction: "POST /checkout",
  userIdentifier: "user-123",
  host: "pod-a",
  k8sNamespace: "shop",
  k8sPod: "checkout-abc",
  sdkName: "opentelemetry",
  tags: { "http.method": "POST", contact: "ops@example.com" },
};

describe("buildNativeErrorEvent (spec §5/§6.1)", () => {
  it("builds a complete error_events row with source=otlp", () => {
    const ev = buildNativeErrorEvent(raw, { eventId: "evt-1" });
    expect(ev.event_id).toBe("evt-1");
    expect(ev.source).toBe("otlp");
    expect(ev.frames).toHaveLength(2);
    expect(ev.frames[0].in_app).toBe(true);
    expect(ev.frames[1].in_app).toBe(false);
    expect(ev.symbolicated).toBe(false);
  });

  it("masks PII in the message and in tags", () => {
    const ev = buildNativeErrorEvent(raw, { eventId: "e" });
    expect(ev.exception_message).toBe("failed for [email] at [ip]");
    expect(ev.tags.contact).toBe("[email]");
    expect(ev.tags["http.method"]).toBe("POST");
  });

  it("hashes the user identifier (sha256) and never stores it raw", () => {
    const ev = buildNativeErrorEvent(raw, { eventId: "e" });
    const expected = createHash("sha256").update("user-123").digest("hex");
    expect(ev.user_id_hash).toBe(expected);
    expect(JSON.stringify(ev)).not.toContain("user-123");
  });

  it("computes a deterministic 40-hex fingerprint", () => {
    const a = buildNativeErrorEvent(raw, { eventId: "a" });
    const b = buildNativeErrorEvent(raw, { eventId: "b" });
    expect(a.fingerprint).toMatch(/^[0-9a-f]{40}$/);
    expect(a.fingerprint).toBe(b.fingerprint); // event id does not affect grouping
  });

  it("generates an event id when none is provided", () => {
    const ev = buildNativeErrorEvent(raw);
    expect(ev.event_id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("empty user identifier yields an empty hash", () => {
    const ev = buildNativeErrorEvent({ ...raw, userIdentifier: "" }, { eventId: "e" });
    expect(ev.user_id_hash).toBe("");
  });
});

describe("deriveTitle / deriveCulprit (spec §6.3)", () => {
  it("title is 'Type: message' (first line, masked)", () => {
    const ev = buildNativeErrorEvent(raw, { eventId: "e" });
    expect(deriveTitle(ev)).toBe("TypeError: failed for [email] at [ip]");
  });

  it("culprit is the top in-app frame", () => {
    const ev = buildNativeErrorEvent(raw, { eventId: "e" });
    expect(deriveCulprit(ev)).toBe("submit (/app/src/order.js)");
  });

  it("culprit falls back to the transaction when there are no frames", () => {
    const ev = buildNativeErrorEvent({ ...raw, stacktrace: "" }, { eventId: "e" });
    expect(deriveCulprit(ev)).toBe("POST /checkout");
  });
});
