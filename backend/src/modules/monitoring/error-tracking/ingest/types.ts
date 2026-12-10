/**
 * Shared ingest types for the native OTLP → Error Event pipeline (spec §5/§6.1,
 * Gate 1). These describe the data as it flows through the pure pipeline stages:
 * OTLP span/log → RawException → ParsedFrame[] → NativeErrorEvent (a row that
 * matches the ClickHouse `error_events` column shape with source='otlp').
 *
 * Everything here is framework-free and deterministic so the whole pipeline is
 * unit-testable without a cluster.
 */

/**
 * Supported stacktrace languages (detected or hinted via
 * `telemetry.sdk.language`). TypeScript shares V8/JS stack shape, so it
 * normalizes to "javascript". C and C++ share the native (GDB/glibc) shape;
 * C# and .NET share the CLR shape ("csharp").
 */
export type StackLanguage =
  | "javascript"
  | "python"
  | "java"
  | "go"
  | "ruby"
  | "php"
  | "c"
  | "cpp"
  | "csharp"
  | "unknown";

/** A normalized stack frame — matches the `error_events.frames` Nested columns. */
export interface ParsedFrame {
  module: string;
  function: string;
  filename: string;
  lineno: number;
  colno: number;
  in_app: boolean;
}

/** Severity levels — matches the `error_events.level` enum (spec §6.1). */
export type ErrorLevel = "debug" | "info" | "warning" | "error" | "fatal";

/**
 * An exception as extracted from an OTLP span event or log record, before
 * parsing/fingerprinting. Mirrors the OTEL exception semantic conventions
 * (`exception.type`, `exception.message`, `exception.stacktrace`) plus the
 * resource/scope context the pipeline needs to build an event row.
 */
export interface RawException {
  type: string;
  message: string;
  stacktrace: string;
  language: StackLanguage;
  handled: boolean;
  level: ErrorLevel;
  timestamp: string; // ISO 8601
  service: string;
  environment: string;
  release: string;
  commitSha: string;
  traceId: string;
  spanId: string;
  transaction: string;
  /** Raw user identifier (email/id/username/ip). Hashed by the builder — never stored raw. */
  userIdentifier: string;
  host: string;
  k8sNamespace: string;
  k8sPod: string;
  sdkName: string;
  tags: Record<string, string>;
}

/**
 * A fully-built native error event, ready to be written to ClickHouse
 * `error_events` and to drive the PostgreSQL issue upsert. `user_id_hash` is a
 * sha256 of the identifier (no raw PII), `exception_message` is PII-masked, and
 * `fingerprint` is the 40-hex grouping key (spec §6.1/§6.3).
 */
export interface NativeErrorEvent {
  event_id: string;
  source: "otlp";
  fingerprint: string;
  fingerprint_version: number;
  level: ErrorLevel;
  timestamp: string;
  service: string;
  environment: string;
  release: string;
  commit_sha: string;
  exception_type: string;
  exception_message: string;
  handled: boolean;
  frames: ParsedFrame[];
  stacktrace_raw: string;
  exception_chain: string;
  symbolicated: boolean;
  trace_id: string;
  span_id: string;
  transaction: string;
  user_id_hash: string;
  host: string;
  k8s_namespace: string;
  k8s_pod: string;
  sdk_name: string;
  tags: Record<string, string>;
}
