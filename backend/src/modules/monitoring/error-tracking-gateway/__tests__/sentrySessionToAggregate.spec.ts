import { sentrySessionToAggregate } from "../translators/sentrySessionToAggregate";

describe("sentrySessionToAggregate", () => {
  it("counts a crashed session", () => {
    const r = sentrySessionToAggregate({
      status: "crashed",
      did: "user-1",
      errors: 2,
      attrs: { release: "2.14.0", environment: "production" },
    });
    expect(r).toEqual({
      release: "2.14.0",
      status: "crashed",
      errors: 2,
      crashed: 1,
      usersDelta: 1,
    });
  });

  it("defaults an ok session with no distinct user", () => {
    const r = sentrySessionToAggregate({ status: "ok" });
    expect(r.crashed).toBe(0);
    expect(r.usersDelta).toBe(0);
    expect(r.errors).toBe(0);
  });
});
