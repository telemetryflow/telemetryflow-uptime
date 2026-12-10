import { tfoStateToSentryStatus, sentryStatusToTfoState } from "../statusSync";

describe("statusSync", () => {
  it("maps TFO state → Sentry status", () => {
    expect(tfoStateToSentryStatus("unresolved")).toBe("unresolved");
    expect(tfoStateToSentryStatus("resolved")).toBe("resolved");
    expect(tfoStateToSentryStatus("ignored")).toBe("ignored");
    expect(tfoStateToSentryStatus("archived")).toBe("ignored");
    expect(tfoStateToSentryStatus("regressed")).toBe("unresolved");
  });

  it("maps Sentry status → TFO state (muted aliases ignored)", () => {
    expect(sentryStatusToTfoState("unresolved")).toBe("unresolved");
    expect(sentryStatusToTfoState("resolved")).toBe("resolved");
    expect(sentryStatusToTfoState("ignored")).toBe("ignored");
    expect(sentryStatusToTfoState("muted")).toBe("ignored");
    expect(sentryStatusToTfoState("something-new")).toBe("unresolved");
  });

  it("round-trips the shared states", () => {
    for (const s of ["unresolved", "resolved", "ignored"] as const) {
      expect(sentryStatusToTfoState(tfoStateToSentryStatus(s))).toBe(s);
    }
  });
});
