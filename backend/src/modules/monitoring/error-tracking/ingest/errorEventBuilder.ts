import { createHash, randomUUID } from "crypto";
import { NativeErrorEvent, ParsedFrame, RawException } from "./types";

/** The minimal shape deriveTitle/deriveCulprit need (native + gateway events). */
export interface TitleSource {
  frames: ParsedFrame[];
  exception_type: string;
  exception_message: string;
  transaction: string;
}
import { parseStacktrace } from "./stacktrace";
import { maskPii, maskTags } from "./piiMasking";
import { computeFingerprint } from "./fingerprint";

/**
 * Build a NativeErrorEvent from a RawException (spec §5/§6.1, Gate 1). Pure +
 * deterministic apart from the generated `event_id` (injectable for tests).
 *
 * Pipeline: parse the stacktrace → mask PII in the message/tags → hash the user
 * identifier (sha256, never store raw) → compute the grouping fingerprint. The
 * output row matches the ClickHouse `error_events` column shape (source='otlp')
 * and feeds the PostgreSQL issue upsert.
 *
 * `stacktrace_raw` is kept verbatim (stack frames are code locations, not user
 * data); the free-text `exception_message` IS masked.
 */
function sha256(s: string): string {
  return createHash("sha256").update(s).digest("hex");
}

export interface BuildOptions {
  /** Override the generated event id (tests pass a fixed value). */
  eventId?: string;
}

export function buildNativeErrorEvent(
  raw: RawException,
  options: BuildOptions = {},
): NativeErrorEvent {
  const { frames } = parseStacktrace(raw.stacktrace, raw.language);
  const maskedMessage = maskPii(raw.message);
  const { fingerprint, version } = computeFingerprint(raw.type, raw.message, frames);

  const stacktraceRaw =
    raw.stacktrace ||
    frames
      .map((f) => `  at ${f.function || "?"} (${f.filename}:${f.lineno}:${f.colno})`)
      .join("\n");

  return {
    event_id: options.eventId ?? randomUUID(),
    source: "otlp",
    fingerprint,
    fingerprint_version: version,
    level: raw.level,
    timestamp: raw.timestamp,
    service: raw.service,
    environment: raw.environment,
    release: raw.release,
    commit_sha: raw.commitSha,
    exception_type: raw.type,
    exception_message: maskedMessage,
    handled: raw.handled,
    frames,
    stacktrace_raw: stacktraceRaw,
    exception_chain: "",
    symbolicated: false,
    trace_id: raw.traceId,
    span_id: raw.spanId,
    transaction: raw.transaction,
    user_id_hash: raw.userIdentifier ? sha256(raw.userIdentifier) : "",
    host: raw.host,
    k8s_namespace: raw.k8sNamespace,
    k8s_pod: raw.k8sPod,
    sdk_name: raw.sdkName,
    tags: maskTags(raw.tags),
  };
}

/**
 * The culprit line for an issue (spec §6.3) — the top in-app frame, or the top
 * frame, rendered as `function (file)`. Used when creating a new issue row.
 */
export function deriveCulprit(event: TitleSource): string {
  const frame = event.frames.find((f) => f.in_app) ?? event.frames[0];
  if (!frame) return event.transaction || "";
  const file = frame.filename ? ` (${frame.filename})` : "";
  return `${frame.function || "?"}${file}`;
}

/** The issue title (spec §6.3) — `ExceptionType: short message`. */
export function deriveTitle(event: TitleSource): string {
  const msg = event.exception_message.split("\n")[0].slice(0, 200);
  return event.exception_type ? `${event.exception_type}: ${msg}`.trim() : msg || "Error";
}
