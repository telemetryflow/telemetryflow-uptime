import {
  buildRateLimitHeader,
  parseRateLimitHeader,
  RateLimit,
} from "../ratelimit/rateLimitHeader";

describe("rateLimitHeader", () => {
  it("builds the X-Sentry-Rate-Limits string", () => {
    expect(
      buildRateLimitHeader([
        { retryAfter: 60, categories: ["transaction"], scope: "key" },
      ]),
    ).toBe("60:transaction:key");
  });

  it("round-trips a multi-category, multi-quota header", () => {
    const limits: RateLimit[] = [
      { retryAfter: 60, categories: ["transaction"], scope: "key" },
      { retryAfter: 2700, categories: ["default", "error", "security"], scope: "organization", reasonCode: "quota" },
    ];
    const header = buildRateLimitHeader(limits);
    expect(header).toBe("60:transaction:key, 2700:default;error;security:organization:quota");
    expect(parseRateLimitHeader(header)).toEqual(limits);
  });

  it("parses an empty header to an empty list", () => {
    expect(parseRateLimitHeader("")).toEqual([]);
  });
});
