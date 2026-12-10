import {
  evaluateFrequencyRule,
  evaluateUsersRule,
  evaluateReleaseNewIssuesRule,
  deriveSubstatus,
  NEW_MAX_EVENTS,
  ESCALATING_MIN_EVENTS,
} from "../evaluators";

describe("evaluateFrequencyRule", () => {
  const rule = { threshold: 100, comparator: "gte" as const };

  it("fires when events are at the threshold (gte)", () => {
    // Arrange / Act
    const r = evaluateFrequencyRule({ eventsInWindow: 100, usersInWindow: 0 }, rule);
    // Assert
    expect(r.firing).toBe(true);
    expect(r.value).toBe(100);
    expect(r.threshold).toBe(100);
  });

  it("does not fire below the threshold", () => {
    const r = evaluateFrequencyRule({ eventsInWindow: 99, usersInWindow: 0 }, rule);
    expect(r.firing).toBe(false);
  });

  it("respects the gt comparator at the boundary", () => {
    const r = evaluateFrequencyRule(
      { eventsInWindow: 100, usersInWindow: 0 },
      { threshold: 100, comparator: "gt" },
    );
    expect(r.firing).toBe(false);
  });

  it("handles a zero/empty window", () => {
    const r = evaluateFrequencyRule({ eventsInWindow: 0, usersInWindow: 0 }, rule);
    expect(r.firing).toBe(false);
    expect(r.value).toBe(0);
  });
});

describe("evaluateUsersRule", () => {
  const rule = { threshold: 50, comparator: "gte" as const };

  it("fires at/above the user threshold", () => {
    expect(evaluateUsersRule({ eventsInWindow: 0, usersInWindow: 50 }, rule).firing).toBe(true);
    expect(evaluateUsersRule({ eventsInWindow: 0, usersInWindow: 51 }, rule).firing).toBe(true);
  });

  it("does not fire below the threshold", () => {
    expect(evaluateUsersRule({ eventsInWindow: 0, usersInWindow: 49 }, rule).firing).toBe(false);
  });
});

describe("evaluateReleaseNewIssuesRule", () => {
  const rule = { threshold: 10, comparator: "gte" as const };

  it("fires when new issues reach the threshold", () => {
    expect(evaluateReleaseNewIssuesRule({ newIssues: 10 }, rule).firing).toBe(true);
  });

  it("does not fire below the threshold", () => {
    expect(evaluateReleaseNewIssuesRule({ newIssues: 9 }, rule).firing).toBe(false);
  });
});

describe("deriveSubstatus", () => {
  const NOW = "2026-11-21T00:00:00Z";

  it("returns 'regressed' when resolved then seen again (highest priority)", () => {
    const s = deriveSubstatus({
      firstSeen: NOW,
      resolvedThenSeen: true,
      currentWindowEvents: 1000,
      priorWindowsAvg: 1,
      totalEvents: 5000,
      now: NOW,
    });
    expect(s).toBe("regressed");
  });

  it("returns 'escalating' on a sustained surge vs the trailing average", () => {
    const s = deriveSubstatus({
      firstSeen: "2026-10-01T00:00:00Z", // old issue, not "new"
      resolvedThenSeen: false,
      currentWindowEvents: 300,
      priorWindowsAvg: 50, // 300 >= 3 * 50
      totalEvents: 5000,
      now: NOW,
    });
    expect(s).toBe("escalating");
  });

  it("returns 'escalating' on a surge up from a zero baseline", () => {
    const s = deriveSubstatus({
      firstSeen: "2026-10-01T00:00:00Z",
      resolvedThenSeen: false,
      currentWindowEvents: ESCALATING_MIN_EVENTS,
      priorWindowsAvg: 0,
      totalEvents: 100,
      now: NOW,
    });
    expect(s).toBe("escalating");
  });

  it("does NOT escalate when the surge is below the meaningful-base floor", () => {
    const s = deriveSubstatus({
      firstSeen: "2026-10-01T00:00:00Z",
      resolvedThenSeen: false,
      currentWindowEvents: ESCALATING_MIN_EVENTS - 1,
      priorWindowsAvg: 0,
      totalEvents: 100,
      now: NOW,
    });
    expect(s).toBe("ongoing");
  });

  it("returns 'new' for a recent, low-volume issue", () => {
    const s = deriveSubstatus({
      firstSeen: "2026-11-19T00:00:00Z", // 2 days old
      resolvedThenSeen: false,
      currentWindowEvents: 3,
      priorWindowsAvg: null, // no history
      totalEvents: 5,
      now: NOW,
    });
    expect(s).toBe("new");
  });

  it("does NOT return 'new' once volume exceeds the cap", () => {
    const s = deriveSubstatus({
      firstSeen: "2026-11-19T00:00:00Z",
      resolvedThenSeen: false,
      currentWindowEvents: 3,
      priorWindowsAvg: null,
      totalEvents: NEW_MAX_EVENTS + 1,
      now: NOW,
    });
    expect(s).toBe("ongoing");
  });

  it("returns 'ongoing' for an old, steady issue", () => {
    const s = deriveSubstatus({
      firstSeen: "2026-01-01T00:00:00Z",
      resolvedThenSeen: false,
      currentWindowEvents: 10,
      priorWindowsAvg: 9,
      totalEvents: 5000,
      now: NOW,
    });
    expect(s).toBe("ongoing");
  });

  it("treats a null first-seen with no surge as 'ongoing'", () => {
    const s = deriveSubstatus({
      firstSeen: null,
      resolvedThenSeen: false,
      currentWindowEvents: 1,
      priorWindowsAvg: null,
      totalEvents: 1,
      now: NOW,
    });
    expect(s).toBe("ongoing");
  });
});
