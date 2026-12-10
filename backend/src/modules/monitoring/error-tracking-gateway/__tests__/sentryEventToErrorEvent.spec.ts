import { createHash } from "crypto";
import { sentryEventToErrorEvent } from "../translators/sentryEventToErrorEvent";

describe("sentryEventToErrorEvent", () => {
  it("maps a realistic event incl. nested frames and hashes the user", () => {
    const event = {
      event_id: "abc",
      level: "error",
      release: "2.14.0",
      environment: "production",
      transaction: "GET /checkout",
      server_name: "web-1",
      sdk: { name: "sentry.javascript.browser" },
      contexts: { trace: { trace_id: "t".repeat(32), span_id: "s".repeat(16) } },
      user: { id: "user-42", email: "x@example.com" },
      tags: { service: "checkout-web", region: "eu" },
      exception: {
        values: [
          {
            type: "TypeError",
            value: "cannot read property",
            mechanism: { handled: false },
            stacktrace: {
              frames: [
                { module: "app", function: "render", filename: "app.js", lineno: 10, colno: 5, in_app: true },
                { function: "lib", filename: "vendor.js", lineno: 1, colno: 1, in_app: false },
              ],
            },
          },
        ],
      },
    };

    const r = sentryEventToErrorEvent(event);

    expect(r.source).toBe("sentry_envelope");
    expect(r.exception_type).toBe("TypeError");
    expect(r.exception_message).toBe("cannot read property");
    expect(r.handled).toBe(false);
    expect(r.symbolicated).toBe(false);
    expect(r.release).toBe("2.14.0");
    expect(r.transaction).toBe("GET /checkout");
    expect(r.trace_id).toBe("t".repeat(32));
    expect(r.frames).toHaveLength(2);
    expect(r.frames[0]).toMatchObject({ function: "render", in_app: true, lineno: 10 });
    // user id (preferred over email) hashed with sha256
    expect(r.user_id_hash).toBe(createHash("sha256").update("user-42").digest("hex"));
    expect(r.tags).toMatchObject({ service: "checkout-web", region: "eu" });
  });

  it("defaults handled=true and empty user hash when absent", () => {
    const r = sentryEventToErrorEvent({ event_id: "e2", message: "oops" });
    expect(r.handled).toBe(true);
    expect(r.user_id_hash).toBe("");
    expect(r.exception_message).toBe("oops");
    expect(r.frames).toEqual([]);
  });
});
