import { buildRcaPrompt } from "../rcaPrompt";

describe("buildRcaPrompt", () => {
  it("includes all required sections and the exception", () => {
    const prompt = buildRcaPrompt({
      issue: { shortId: "CHK-1", title: "NPE in cart", culprit: "CartService.total", level: "error" },
      event: {
        exceptionType: "NullPointerException",
        exceptionMessage: "cart is null",
        handled: false,
        release: "2.14.0",
        traceId: "abc",
        host: "worker-1",
        frames: [{ function: "total", module: "checkout", filename: "CartService.java", lineno: 88, inApp: true }],
      },
    });
    for (const h of ["## Issue", "## Latest event", "## In-app stack", "## Suspect commits", "## Related logs", "## Task"]) {
      expect(prompt).toContain(h);
    }
    expect(prompt).toContain("NullPointerException");
    expect(prompt).toContain("total");
  });

  it("never leaks the literal 'undefined' when fields are missing", () => {
    const prompt = buildRcaPrompt({ issue: {}, event: null });
    expect(prompt).not.toContain("undefined");
    expect(prompt).toContain("(none)");
  });
});
