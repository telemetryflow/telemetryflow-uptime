/**
 * Vitest global setup — runs before every test file.
 *
 * 1. dayjs plugins (utc / timezone) — normally installed by src/plugins/dayjs.ts
 *    via main.ts, which is not executed in the test environment.
 * 2. Force mock-data mode so components never reach a real backend (headless
 *    tests otherwise fail with ECONNREFUSED :3000). config.useMock reads
 *    window.__TELEMETRYFLOW_RUNTIME__ (see src/config/runtime.ts).
 * 3. Stub Naive UI's provider-injected hooks (useMessage / useDialog / … ) so
 *    components that call them at setup don't throw "Need to install with
 *    app.use function" when mounted without an NMessageProvider ancestor. Every
 *    other naive-ui export stays real.
 */
import { vi } from "vitest";
import { config as vtuConfig } from "@vue/test-utils";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import timezone from "dayjs/plugin/timezone";
import { i18n } from "@/platform/i18n";

dayjs.extend(utc);
dayjs.extend(timezone);

// ── (0) Install i18n globally on every mount ─────────────────────────────────
// The universal headless failure was `useI18n()` throwing "Need to install with
// app.use function" (no i18n installed on the test app). Installing the app's
// i18n on @vue/test-utils' global config fixes it for ALL mounts. Router + pinia
// are deliberately NOT installed here — specs provide their own (installing a
// second router raises "Cannot redefine property: $route").
vtuConfig.global.plugins = [i18n];

// ── (2) Runtime flags — force mock mode + a test env name ────────────────────
const w = globalThis as unknown as { window?: Record<string, unknown> };
w.window = w.window || {};
(w.window as Record<string, unknown>).__TELEMETRYFLOW_RUNTIME__ = {
  ...((w.window as Record<string, unknown>).__TELEMETRYFLOW_RUNTIME__ as object),
  TELEMETRYFLOW_USE_MOCK: "true",
  TELEMETRYFLOW_ENV: "test",
};

// ── (3) Naive UI provider-hook stubs (no-ops) ────────────────────────────────
vi.mock("naive-ui", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  const message = {
    info: () => {}, success: () => {}, warning: () => {}, error: () => {},
    loading: () => {}, create: () => {}, destroyAll: () => {},
  };
  const notification = {
    info: () => ({ destroy: () => {} }), success: () => ({ destroy: () => {} }),
    warning: () => ({ destroy: () => {} }), error: () => ({ destroy: () => {} }),
    create: () => ({ destroy: () => {} }), destroyAll: () => {},
  };
  const dialog = {
    info: () => ({ destroy: () => {} }), success: () => ({ destroy: () => {} }),
    warning: () => ({ destroy: () => {} }), error: () => ({ destroy: () => {} }),
    create: () => ({ destroy: () => {} }), destroyAll: () => {},
  };
  return {
    ...actual,
    useMessage: () => message,
    useNotification: () => notification,
    useDialog: () => dialog,
    useLoadingBar: () => ({ start: () => {}, finish: () => {}, error: () => {} }),
    useModal: () => ({ create: () => ({ destroy: () => {} }), destroyAll: () => {} }),
  };
});
