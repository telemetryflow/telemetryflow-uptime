import { ForbiddenException } from "@nestjs/common";
import { GUARDS_METADATA } from "@nestjs/common/constants";
import { PermissionsGuard } from "../../auth/guards/permissions.guard";
import { PERMISSIONS_KEY } from "../../auth/decorators/permissions.decorator";
import { ApiKeyReadGuard } from "../shared/presentation/guards/ApiKeyRead.guard";
import { TelemetryAnalysisController } from "../shared/presentation/controllers/TelemetryAnalysis.controller";
import { LogsV2Controller } from "../logs/presentation/controllers/LogsV2.controller";
import { MetricsV2Controller } from "../metrics/presentation/controllers/MetricsV2.controller";
import { TracesV2Controller } from "../traces/presentation/controllers/TracesV2.controller";
import { LogsSearchService } from "../shared/services/LogsSearch.service";
import { Reflector } from "@nestjs/core";

const ctx = (permissions: string[] | undefined, controller: object) => ({
  getHandler: () => () => undefined,
  getClass: () => controller,
  switchToHttp: () => ({ getRequest: () => (permissions ? { apiKey: { permissions } } : {}) }),
});

describe("API key telemetry reads", () => {
  const guard = new ApiKeyReadGuard(new Reflector());

  it.each([
    [LogsV2Controller, "telemetry:logs:read"],
    [MetricsV2Controller, "telemetry:metrics:read"],
    [TracesV2Controller, "telemetry:traces:read"],
  ])("%p requires %s", (controller, permission) => {
    expect(Reflect.getMetadata(GUARDS_METADATA, controller)).toContain(ApiKeyReadGuard);
    expect(() => guard.canActivate(ctx([permission.replace(":read", ":write")], controller) as never)).toThrow(ForbiddenException);
    expect(() => guard.canActivate(ctx(undefined, controller) as never)).toThrow(ForbiddenException);
    expect(guard.canActivate(ctx([permission], controller) as never)).toBe(true);
    expect(guard.canActivate(ctx(["telemetry:read"], controller) as never)).toBe(true);
  });
});

describe("telemetry analysis routes", () => {
  it("each declares a read permission and uses PermissionsGuard", () => {
    expect(Reflect.getMetadata(GUARDS_METADATA, TelemetryAnalysisController)).toContain(PermissionsGuard);
    const proto = TelemetryAnalysisController.prototype as unknown as Record<string, object>;
    for (const name of Object.getOwnPropertyNames(proto).filter((n) => n !== "constructor")) {
      expect(Reflect.getMetadata(PERMISSIONS_KEY, proto[name])).toEqual([expect.stringMatching(/^telemetry:(metrics|logs|traces):read$/)]);
    }
  });

  it("rejects a user with no organization instead of using the default", async () => {
    const metrics = { getCardinalityReport: jest.fn() };
    const controller = new TelemetryAnalysisController(metrics as never, {} as never, {} as never);
    await expect((async () => controller.getCardinality({} as never))()).rejects.toThrow(ForbiddenException);
    expect(metrics.getCardinalityReport).not.toHaveBeenCalled();
  });

  it("treats search terms literally when highlighting", () => {
    const service = new LogsSearchService({} as never) as unknown as { highlightText(t: string, q: string[], o: string, c: string): string[] };
    expect(service.highlightText("call f(x)", ["f("], "<", ">")).toEqual(["call <f(>x)"]);
  });
});
