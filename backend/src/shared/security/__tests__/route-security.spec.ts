/**
 * Zero-trust regression gate over EVERY controller in the application.
 *
 * Fails when a route is neither authenticated nor explicitly public, when the
 * set of public routes changes, or when @RequirePermissions is declared without
 * the guard that enforces it.
 */
import * as fs from "fs";
import * as path from "path";

import { PERMISSIONS_KEY } from "../../../modules/auth/decorators/permissions.decorator";
import {
  declaredGuards,
  hasAuthentication,
  isPublicRoute,
} from "../route-security";

const SRC = path.resolve(__dirname, "../../..");

/**
 * Adding a line here means "anyone on the network may call this". Review it.
 *
 * Scope note: this is the TelemetryFlow Uptime build, a subset of the full
 * platform. SSO (SsoController + AuthController.ssoCallback/ssoLogin), ITSM
 * inbound webhooks, public dashboards/graphs, RUM ingest, Sentry gateway/webhook
 * and short-graph redirects are NOT part of the Uptime surface — their
 * controllers do not exist in this repo — so their previously-public routes are
 * intentionally absent below (removing them narrows the public surface; it never
 * exposes anything new). The "no route is neither authenticated nor explicitly
 * public" guard below still holds every actually-present route to account.
 */
const PUBLIC_ROUTES: string[] = [
  "AppController.getRoot",
  "AppController.getVersion",
  "AuthController.confirmPasswordReset",
  "AuthController.login",
  "AuthController.oauthCallback",
  "AuthController.oauthLogin",
  "AuthController.refresh",
  "AuthController.register",
  "AuthController.requestPasswordReminder",
  "AuthController.requestPasswordReset",
  "AuthController.resendVerificationEmail",
  "AuthController.verifyEmail",
  "AuthController.verifyMfa",
  "EmailVerificationController.verifyByCode",
  "EmailVerificationController.verifyByToken",
  "HealthController.getVersion",
  "HealthController.health",
  "HealthController.metrics",
  "PasswordResetController.forgotPassword",
  "PasswordResetController.requestPasswordReminder",
  "PasswordResetController.resetPassword",
  "PasswordResetController.validateToken",
  "PublicStatusPageController.confirmSubscription",
  "PublicStatusPageController.getPublicStatusPage",
  "PublicStatusPageController.getPublicStatusPageByToken",
  "PublicStatusPageController.subscribe",
  "PublicStatusPageController.unsubscribe",
];

interface Route {
  id: string;
  handler: object;
  controller: { name: string };
}

function controllerFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      return entry.name === "__tests__" ? [] : controllerFiles(full);
    }
    if (!full.endsWith(".ts") || full.endsWith(".spec.ts")) return [];
    return /^@(Controller|WebSocketGateway)\(/m.test(
      fs.readFileSync(full, "utf8"),
    )
      ? [full]
      : [];
  });
}

function collectRoutes(): Route[] {
  const routes: Route[] = [];
  for (const file of controllerFiles(SRC)) {
    const exported = Object.values(
      require(file) as Record<string, unknown>,
    ).filter((value): value is Function => typeof value === "function");

    for (const controller of exported) {
      const prototype = controller.prototype;
      if (!prototype) continue;
      for (const name of Object.getOwnPropertyNames(prototype)) {
        const handler = Object.getOwnPropertyDescriptor(prototype, name)?.value;
        if (typeof handler !== "function") continue;
        const isEndpoint = [
          "method", // HTTP verb
          "microservices:pattern", // gRPC / message
          "websockets:message_mapping",
        ].some((key) => Reflect.hasMetadata(key, handler));
        if (isEndpoint) {
          routes.push({
            id: `${controller.name}.${name}`,
            handler,
            controller,
          });
        }
      }
    }
  }
  return routes;
}

describe("route security (zero trust)", () => {
  let routes: Route[];

  beforeAll(() => {
    routes = collectRoutes();
  }, 300_000);

  it("discovers the application's routes", () => {
    // Sanity that route discovery actually walked the controllers. The Uptime
    // build is a scoped subset (~255 routes), far smaller than the full
    // platform, so this is a low floor that still proves the scanner ran.
    expect(routes.length).toBeGreaterThan(100);
  });

  it("has no route that is neither authenticated nor explicitly public", () => {
    const open = routes
      .filter(
        (r) =>
          !isPublicRoute(r.handler) &&
          !hasAuthentication(r.handler, r.controller),
      )
      .map((r) => r.id);

    expect(open).toEqual([]);
  });

  it("exposes exactly the reviewed public routes", () => {
    const actual = routes
      .filter((r) => isPublicRoute(r.handler))
      .map((r) => r.id)
      .sort();

    expect(actual).toEqual([...PUBLIC_ROUTES].sort());
  });

  it("never declares @RequirePermissions without a guard that enforces it", () => {
    const dead = routes
      .filter((r) => {
        const required =
          Reflect.getMetadata(PERMISSIONS_KEY, r.handler) ??
          Reflect.getMetadata(PERMISSIONS_KEY, r.controller);
        if (!required?.length) return false;
        return !declaredGuards(r.handler, r.controller).some(
          (g) =>
            // The API-key guards enforce the same metadata against key scopes.
            ["PermissionsGuard", "ApiKeyGuard", "ApiKeyReadGuard"].includes(
              (g as { name: string }).name,
            ),
        );
      })
      .map((r) => r.id);

    expect(dead).toEqual([]);
  });

  it("restricts shared queue and cache administration to platform operators", () => {
    const admin = routes.filter((r) =>
      /^(QueueAdminController|CacheAdminController)\./.test(r.id),
    );

    expect(admin.length).toBeGreaterThanOrEqual(16);
    for (const r of admin) {
      const names = declaredGuards(r.handler, r.controller).map(
        (g) => (g as { name: string }).name,
      );
      expect(names).toEqual(["JwtAuthGuard", "PlatformAdminGuard"]);
    }
  });

  it("registers DefaultDenyGuard globally", () => {
    const appModule = fs.readFileSync(path.join(SRC, "app.module.ts"), "utf8");

    expect(appModule).toMatch(
      /provide:\s*APP_GUARD,\s*useClass:\s*DefaultDenyGuard/,
    );
  });
});
