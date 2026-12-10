import { Inject, Injectable, Logger } from "@nestjs/common";
import {
  IErrorProjectRepository,
  ERROR_PROJECT_REPOSITORY,
} from "../domain/repositories/IErrorProjectRepository";
import { ErrorIngestService } from "./ErrorIngestService";
import { AttrMap, OtlpExceptionInput, attributesToMap } from "./exceptionExtractor";

/**
 * ErrorTrackingOtlpTap — the native OTLP → Error Event entrypoint (Gate 1,
 * spec §5). Called best-effort from the OTLP ingest controller (failure-isolated,
 * never breaks telemetry ingestion), mirroring the ai-obs normalizer tap.
 *
 * It walks the raw OTLP payloads for error signal — span `exception` events and
 * ERROR-severity (≥17) log records — turns each into an OtlpExceptionInput,
 * resolves the owning project by service+environment, and hands them to
 * ErrorIngestService.ingestOtlp (which extracts, fingerprints, groups, writes
 * and publishes). The collectors are pure + exported for unit testing.
 */

const ERROR_SEVERITY_MIN = 17; // OTLP ERROR range starts at 17

/** OTLP id → hex (passthrough for strings, byte arrays → hex). */
function idToHex(value: unknown): string {
  if (!value) return "";
  if (typeof value === "string") return value;
  const bytes = (value as { data?: number[] }).data ?? (value as number[]);
  if (!bytes || typeof (bytes as unknown[])[Symbol.iterator] !== "function")
    return String(value);
  return Array.from(bytes as Iterable<number>)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** OTLP unixNano (string|number) → ISO 8601; falls back to now. */
function nanoToIso(nano: unknown): string {
  if (nano === undefined || nano === null || nano === "") {
    return new Date().toISOString();
  }
  try {
    const ms = Number(BigInt(String(nano)) / 1000000n);
    return new Date(ms).toISOString();
  } catch {
    return new Date().toISOString();
  }
}

function extractLogBody(body: unknown): string {
  if (!body) return "";
  if (typeof body === "string") return body;
  const b = body as Record<string, unknown>;
  if (b.stringValue !== undefined) return String(b.stringValue);
  if (b.intValue !== undefined) return String(b.intValue);
  if (b.doubleValue !== undefined) return String(b.doubleValue);
  if (b.boolValue !== undefined) return String(b.boolValue);
  return "";
}

/** Pull exception inputs from OTLP resourceSpans (span `exception` events). Pure. */
export function collectExceptionInputsFromSpans(
  resourceSpans: unknown[],
): OtlpExceptionInput[] {
  const out: OtlpExceptionInput[] = [];
  if (!Array.isArray(resourceSpans)) return out;

  for (const rs of resourceSpans as any[]) {
    const resource = attributesToMap(rs?.resource?.attributes);
    const scopeSpans = rs?.scopeSpans ?? rs?.scope_spans ?? [];
    for (const ss of scopeSpans) {
      for (const span of ss?.spans ?? []) {
        const events = span?.events ?? span?.Events ?? [];
        const traceId = idToHex(span?.traceId ?? span?.trace_id);
        const spanId = idToHex(span?.spanId ?? span?.span_id);
        const transaction = String(span?.name ?? "");
        for (const ev of events) {
          if ((ev?.name ?? "") !== "exception") continue;
          const attributes = attributesToMap(ev?.attributes);
          out.push({
            attributes,
            resource,
            traceId,
            spanId,
            transaction,
            timestamp: nanoToIso(ev?.timeUnixNano ?? ev?.time_unix_nano),
          });
        }
      }
    }
  }
  return out;
}

/** Pull exception inputs from OTLP resourceLogs (ERROR-severity records). Pure. */
export function collectExceptionInputsFromLogs(
  resourceLogs: unknown[],
): OtlpExceptionInput[] {
  const out: OtlpExceptionInput[] = [];
  if (!Array.isArray(resourceLogs)) return out;

  for (const rl of resourceLogs as any[]) {
    const resource = attributesToMap(rl?.resource?.attributes);
    const scopeLogs = rl?.scopeLogs ?? rl?.scope_logs ?? [];
    for (const sl of scopeLogs) {
      const scopeName = String(sl?.scope?.name ?? "");
      const logRecords = sl?.logRecords ?? sl?.log_records ?? [];
      for (const log of logRecords) {
        const severityNumber = Number(
          log?.severityNumber ?? log?.severity_number ?? 0,
        );
        if (severityNumber < ERROR_SEVERITY_MIN) continue;
        out.push({
          attributes: attributesToMap(log?.attributes),
          resource,
          traceId: idToHex(log?.traceId ?? log?.trace_id),
          spanId: idToHex(log?.spanId ?? log?.span_id),
          transaction: scopeName,
          timestamp: nanoToIso(log?.timeUnixNano ?? log?.time_unix_nano),
          severityNumber,
          body: extractLogBody(log?.body),
        });
      }
    }
  }
  return out;
}

function groupKey(resource: AttrMap): { service: string; environment: string } {
  const service = String(resource["service.name"] ?? "unknown");
  const environment = String(
    resource["deployment.environment"] ??
      resource["deployment.environment.name"] ??
      "production",
  );
  return { service, environment };
}

@Injectable()
export class ErrorTrackingOtlpTap {
  private readonly logger = new Logger(ErrorTrackingOtlpTap.name);

  constructor(
    @Inject(ERROR_PROJECT_REPOSITORY)
    private readonly projects: IErrorProjectRepository,
    private readonly ingest: ErrorIngestService,
  ) {}

  /** Best-effort: never throws (telemetry ingestion must not fail on error-tap). */
  async tapTraces(resourceSpans: unknown[], tenantId: string): Promise<number> {
    return this.dispatch(collectExceptionInputsFromSpans(resourceSpans), tenantId);
  }

  async tapLogs(resourceLogs: unknown[], tenantId: string): Promise<number> {
    return this.dispatch(collectExceptionInputsFromLogs(resourceLogs), tenantId);
  }

  private async dispatch(
    inputs: OtlpExceptionInput[],
    tenantId: string,
  ): Promise<number> {
    if (inputs.length === 0) return 0;

    // Group by service+environment so each group resolves to one project.
    const groups = new Map<string, OtlpExceptionInput[]>();
    for (const input of inputs) {
      const { service, environment } = groupKey(input.resource);
      const key = `${service}::${environment}`;
      const arr = groups.get(key);
      if (arr) arr.push(input);
      else groups.set(key, [input]);
    }

    let accepted = 0;
    for (const [key, groupInputs] of groups) {
      const [service, environment] = key.split("::");
      try {
        const project = await this.projects.findOrCreateByServiceEnv(
          tenantId,
          service,
          environment,
        );
        const res = await this.ingest.ingestOtlp(groupInputs, {
          tenantId,
          projectId: project.id,
          workspaceId: project.workspaceId,
        });
        accepted += res.accepted;
      } catch (error) {
        this.logger.warn(
          `error-tap dispatch failed for ${key}: ${(error as Error).message}`,
        );
      }
    }
    return accepted;
  }
}
