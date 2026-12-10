/**
 * Standard API error-message extraction (localized).
 *
 * The backend `HttpExceptionFilter` wraps EVERY error as
 * `{ success:false, code, message, statusCode, details?, error:{...} }`. The
 * machine-readable `code` is language-neutral; the `message` is English.
 *
 * Resolution order:
 *   1. Localize by `code` — if an `errors.codes.<CODE>` i18n key exists, return
 *      its translation in the active locale (with `details` as named params).
 *      This is how en/id/ar localization happens: the backend ships the code,
 *      the client translates it.
 *   2. Fall back to the backend English `message` (string, or a class-validator
 *      string[] joined so all validation failures surface at once).
 *   3. Fall back to the axios/network message, then the caller's `fallback`.
 *
 * Reading top-level `response.data.message` (as several views did) also works
 * now because the filter mirrors the message there, but prefer this helper so
 * errors are localized consistently.
 */
import { i18n } from "@/platform/i18n";

interface ApiErrorShape {
  response?: {
    data?: {
      error?: { code?: unknown; message?: unknown; details?: unknown };
      code?: unknown;
      message?: unknown;
      details?: unknown;
    };
  };
  message?: string;
}

export function getApiErrorMessage(err: unknown, fallback: string): string {
  const e = err as ApiErrorShape;
  const data = e?.response?.data;

  // 1. Localize by stable error code when a translation exists.
  const code = data?.error?.code ?? data?.code;
  if (typeof code === "string" && code) {
    const key = `errors.codes.${code}`;
    const g = i18n.global as unknown as {
      te: (k: string) => boolean;
      t: (k: string, named?: Record<string, unknown>) => string;
    };
    if (g.te(key)) {
      const details = (data?.error?.details ?? data?.details) as
        | Record<string, unknown>
        | undefined;
      return g.t(key, details ?? {});
    }
  }

  // 2. Backend English message (string or validation array).
  const apiMsg = data?.error?.message ?? data?.message;
  if (Array.isArray(apiMsg)) return apiMsg.filter(Boolean).join("; ");
  if (typeof apiMsg === "string" && apiMsg.trim()) return apiMsg;

  // 3. Network/axios message, then the caller's fallback.
  return e?.message ?? fallback;
}
