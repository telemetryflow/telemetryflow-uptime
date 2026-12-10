import { ExecutionContext } from "@nestjs/common";
import { FlareRateLimitGuard } from "../FlareRateLimit.guard";
import { RateLimiterService } from "@/modules/auth/services/rate-limiter.service";
import {
  FLARE_INGEST_LIMIT,
  FLARE_INGEST_WINDOW_MS,
} from "../../domain/constants";

function ctx(req: unknown): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
}

function build() {
  const rateLimiter = {
    checkRateLimit: jest.fn().mockResolvedValue(true),
  } as unknown as jest.Mocked<RateLimiterService>;
  const guard = new FlareRateLimitGuard(rateLimiter);
  return { guard, rateLimiter };
}

describe("FlareRateLimitGuard", () => {
  it("throttles per organization using the ingest limit/window", async () => {
    const { guard, rateLimiter } = build();
    const ok = await guard.canActivate(
      ctx({ apiKey: { id: "k1", organizationId: "org-1" } }),
    );
    expect(ok).toBe(true);
    expect(rateLimiter.checkRateLimit).toHaveBeenCalledWith(
      "irm-flare-ingest:org-1",
      FLARE_INGEST_LIMIT,
      FLARE_INGEST_WINDOW_MS,
    );
  });

  it("propagates the limiter's rejection when the window is exceeded", async () => {
    const { guard, rateLimiter } = build();
    (rateLimiter.checkRateLimit as jest.Mock).mockRejectedValue(
      new Error("Too Many Requests"),
    );
    await expect(
      guard.canActivate(ctx({ apiKey: { id: "k1", organizationId: "org-1" } })),
    ).rejects.toThrow("Too Many Requests");
  });

  it("does nothing (allows) when no authenticated org is present", async () => {
    const { guard, rateLimiter } = build();
    const ok = await guard.canActivate(ctx({}));
    expect(ok).toBe(true);
    expect(rateLimiter.checkRateLimit).not.toHaveBeenCalled();
  });
});
