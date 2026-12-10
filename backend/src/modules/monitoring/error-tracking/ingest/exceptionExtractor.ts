import { ErrorLevel, RawException } from "./types";
import { normalizeLanguage } from "./stacktrace";

/**
 * Extract a RawException from OTLP data (spec §5.1/§5.2, Gate 1). Pure.
 *
 * Two inbound shapes, both standard OpenTelemetry:
 *  - a span EVENT named "exception" carrying the `exception.*` semantic-convention
 *    attributes (the canonical source), with trace/span ids + resource context.
 *  - a LOG record with severityNumber ≥ ERROR (17) that either carries the same
 *    `exception.*` attributes or just a body message.
 *
 * The caller flattens OTLP KeyValue lists into plain maps first (helper below);
 * the extractor itself is a pure transform over those maps so it is fully
 * unit-testable without the OTLP transport.
 */

/** OTLP AnyValue is unwrapped to a primitive by `attributesToMap`. */
export type AttrMap = Record<string, string | number | boolean>;

export interface OtlpExceptionInput {
  /** merged resource + scope + event/record attributes, already flattened */
  attributes: AttrMap;
  /** resource attributes (service.name, deployment.environment, …) */
  resource: AttrMap;
  traceId: string;
  spanId: string;
  /** span name / log scope — used as the `transaction` */
  transaction: string;
  /** ISO 8601; caller converts OTLP unixNano → ISO */
  timestamp: string;
  /** OTLP severityNumber for logs (1..24); undefined for span events */
  severityNumber?: number;
  /** optional free-text body (logs) used as a message fallback */
  body?: string;
}

const str = (m: AttrMap, k: string, fallback = ""): string => {
  const v = m[k];
  return v === undefined || v === null ? fallback : String(v);
};

/** Flatten an OTLP KeyValue[] (`{key, value:{stringValue|intValue|boolValue|...}}`) to a map. */
export function attributesToMap(kvs: unknown): AttrMap {
  const out: AttrMap = {};
  if (!Array.isArray(kvs)) return out;
  for (const kv of kvs) {
    const key = (kv as any)?.key;
    const value = (kv as any)?.value;
    if (typeof key !== "string" || value == null) continue;
    if ("stringValue" in value) out[key] = String(value.stringValue);
    else if ("intValue" in value) out[key] = Number(value.intValue);
    else if ("doubleValue" in value) out[key] = Number(value.doubleValue);
    else if ("boolValue" in value) out[key] = Boolean(value.boolValue);
    else if ("bytesValue" in value) out[key] = String(value.bytesValue);
  }
  return out;
}

/** OTLP severityNumber → our level enum (spec §6.1). */
export function severityToLevel(severityNumber: number | undefined): ErrorLevel {
  if (severityNumber === undefined) return "error";
  if (severityNumber >= 21) return "fatal"; // FATAL range 21-24
  if (severityNumber >= 17) return "error"; // ERROR range 17-20
  if (severityNumber >= 13) return "warning"; // WARN range 13-16
  if (severityNumber >= 9) return "info"; // INFO range 9-12
  return "debug";
}

/**
 * Extract a RawException, or null when the input carries no exception signal
 * (no `exception.type`/`exception.message`/`exception.stacktrace` and, for
 * logs, severity below ERROR). Returning null lets the caller drop non-error
 * telemetry cheaply.
 */
export function extractException(input: OtlpExceptionInput): RawException | null {
  const a = input.attributes;
  const r = input.resource;

  const type = str(a, "exception.type");
  const stacktrace = str(a, "exception.stacktrace");
  const attrMessage = str(a, "exception.message");
  const message = attrMessage || input.body || "";

  const hasException = Boolean(type || stacktrace || attrMessage);
  const isErrorLog =
    input.severityNumber !== undefined && input.severityNumber >= 17 && Boolean(message);

  if (!hasException && !isErrorLog) return null;

  // OTEL `exception.escaped=true` means the exception escaped the span → unhandled.
  const escaped = a["exception.escaped"];
  const handled = escaped === undefined ? false : !(escaped === true || escaped === "true");

  const language = normalizeLanguage(
    str(r, "telemetry.sdk.language") || str(a, "telemetry.sdk.language"),
  );

  const tags: Record<string, string> = {};
  for (const [k, v] of Object.entries(a)) {
    if (k.startsWith("exception.") || k.startsWith("telemetry.sdk.")) continue;
    tags[k] = String(v);
  }

  return {
    type: type || (isErrorLog ? "LogError" : "Error"),
    message,
    stacktrace,
    language,
    handled,
    level: severityToLevel(input.severityNumber),
    timestamp: input.timestamp,
    service: str(r, "service.name"),
    environment: str(r, "deployment.environment", str(r, "deployment.environment.name")),
    release: str(r, "service.version"),
    commitSha: str(r, "vcs.repository.ref.revision") || str(a, "commit.sha"),
    traceId: input.traceId,
    spanId: input.spanId,
    transaction: input.transaction,
    userIdentifier:
      str(a, "enduser.id") || str(a, "user.id") || str(a, "user.email") || str(a, "client.address"),
    host: str(r, "host.name") || str(r, "host.id"),
    k8sNamespace: str(r, "k8s.namespace.name"),
    k8sPod: str(r, "k8s.pod.name"),
    sdkName: str(r, "telemetry.sdk.name") || str(a, "telemetry.sdk.name"),
    tags,
  };
}
