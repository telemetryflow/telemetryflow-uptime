/**
 * Sentry event JSON → a row matching the ClickHouse `error_events` column shape
 * (spec §6.1 / §14.3). Pure. User identifiers are hashed (sha256) so no raw PII
 * is stored. Implemented from the public event schema (no Sentry code).
 */
import { createHash } from "crypto";

export interface MappedFrame {
  module: string;
  function: string;
  filename: string;
  lineno: number;
  colno: number;
  in_app: boolean;
}

export interface MappedErrorEvent {
  event_id: string;
  source: "sentry_envelope";
  level: string;
  exception_type: string;
  exception_message: string;
  handled: boolean;
  frames: MappedFrame[];
  stacktrace_raw: string;
  exception_chain: string;
  symbolicated: false;
  release: string;
  commit_sha: string;
  trace_id: string;
  span_id: string;
  transaction: string;
  user_id_hash: string;
  host: string;
  environment: string;
  service: string;
  sdk_name: string;
  tags: Record<string, string>;
}

function sha256(s: string): string {
  return createHash("sha256").update(s).digest("hex");
}

function normalizeTags(tags: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!tags) return out;
  if (Array.isArray(tags)) {
    for (const t of tags) {
      if (Array.isArray(t) && t.length >= 2) out[String(t[0])] = String(t[1]);
    }
  } else if (typeof tags === "object") {
    for (const [k, v] of Object.entries(tags as Record<string, unknown>)) {
      out[k] = String(v);
    }
  }
  return out;
}

export function sentryEventToErrorEvent(event: Record<string, any>): MappedErrorEvent {
  const values: any[] = event?.exception?.values ?? [];
  const last = values[values.length - 1] ?? {};
  const frames: MappedFrame[] = (last?.stacktrace?.frames ?? []).map((f: any) => ({
    module: String(f?.module ?? ""),
    function: String(f?.function ?? ""),
    filename: String(f?.filename ?? f?.abs_path ?? ""),
    lineno: Number(f?.lineno ?? 0),
    colno: Number(f?.colno ?? f?.col ?? 0),
    in_app: Boolean(f?.in_app ?? false),
  }));

  const trace = event?.contexts?.trace ?? {};
  const user = event?.user ?? {};
  const userIdent = user.id ?? user.email ?? user.username ?? user.ip_address ?? "";
  const handled = last?.mechanism?.handled;

  return {
    event_id: String(event?.event_id ?? ""),
    source: "sentry_envelope",
    level: String(event?.level ?? "error"),
    exception_type: String(last?.type ?? ""),
    exception_message: String(last?.value ?? event?.message ?? ""),
    handled: handled === undefined ? true : Boolean(handled),
    frames,
    stacktrace_raw: frames
      .map((f) => `  at ${f.function || "?"} (${f.filename}:${f.lineno}:${f.colno})`)
      .join("\n"),
    exception_chain:
      values.length > 1
        ? JSON.stringify(values.map((v) => ({ type: v?.type ?? "", value: v?.value ?? "" })))
        : "",
    symbolicated: false,
    release: String(event?.release ?? ""),
    commit_sha: String(event?.contexts?.commit?.id ?? ""),
    trace_id: String(trace?.trace_id ?? ""),
    span_id: String(trace?.span_id ?? ""),
    transaction: String(event?.transaction ?? ""),
    user_id_hash: userIdent ? sha256(String(userIdent)) : "",
    host: String(event?.server_name ?? ""),
    environment: String(event?.environment ?? ""),
    service: String(event?.tags?.service ?? event?.sdk?.name ?? ""),
    sdk_name: String(event?.sdk?.name ?? ""),
    tags: normalizeTags(event?.tags),
  };
}
