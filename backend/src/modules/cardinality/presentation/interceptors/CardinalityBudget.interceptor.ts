/**
 * Cardinality — OTLP-edge budget-guard interceptor (Wave 6).
 *
 * A NON-BLOCKING backstop for the agent-side dimension policies: applied on the
 * OTLP ingest controller (AFTER the ingestion auth guard so the org is already
 * resolved), it samples the attribute-key space of each batch, feeds the
 * rolling per-org × signal cardinality tracker, and enforces the configured
 * budget. On a hard breach it records the shed decision + raises an alert and
 * sets a disclosure response header — it NEVER drops data here (actual value
 * sampling is done agent-side by the pushed dimension policy; the edge is the
 * backstop that detects, discloses, and alerts).
 *
 * Org is taken ONLY from `req.apiKey.organizationId` (set by IngestionAuthGuard)
 * — never from a header/body. Any error is swallowed: guarding must never break
 * ingestion.
 *
 * WIRING (reported, not forced — the OTLP controller is registered in
 * app.module.ts which this wave does not edit): add
 * `@UseInterceptors(CardinalityBudgetInterceptor)` to `OtlpIngestController` and
 * provide this interceptor + import `CardinalityModule` where that controller is
 * registered.
 */
import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from "@nestjs/common";
import { Request, Response } from "express";
import { Observable } from "rxjs";
import { tap } from "rxjs/operators";
import { CardinalityBudgetGuardService } from "../../application/services/CardinalityBudgetGuard.service";

/** Max attribute values sampled from a single batch (bounds the hot path). */
const MAX_SAMPLE_PER_BATCH = 5_000;

/** Map an ingest route path to a signal type. */
function signalFromPath(path: string): string | null {
  if (path.includes("/metrics")) return "metrics";
  if (path.includes("/traces")) return "traces";
  if (path.includes("/logs")) return "logs";
  return null;
}

@Injectable()
export class CardinalityBudgetInterceptor implements NestInterceptor {
  private readonly logger = new Logger(CardinalityBudgetInterceptor.name);

  constructor(private readonly guard: CardinalityBudgetGuardService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<Request>();
    const res = context.switchToHttp().getResponse<Response>();
    // Fire-and-forget: never block or fail ingestion on the guard path.
    void this.evaluate(req, res).catch((error) => {
      this.logger.debug(
        `budget interceptor skipped: ${error instanceof Error ? error.message : String(error)}`,
      );
    });
    return next.handle().pipe(tap());
  }

  private async evaluate(req: Request, res: Response): Promise<void> {
    const organizationId = (req as any).apiKey?.organizationId as
      | string
      | undefined;
    if (!organizationId) return; // unauthenticated community path — skip
    const signalType = signalFromPath(req.path ?? "");
    if (!signalType) return;

    const values = this.extractAttributeValues(req.body);
    if (values.length === 0) return;

    const observed = this.guard.observe(organizationId, signalType, values);
    const decision = await this.guard.enforce(organizationId, signalType, observed);
    if (decision.level !== "ok") {
      // Disclosure header — the response reveals that sampling is in effect.
      try {
        res.setHeader("x-tfo-cardinality-budget", decision.level);
        if (decision.shed) {
          res.setHeader("x-tfo-cardinality-sampled", "t5_sampled");
        }
      } catch {
        // headers may already be sent — non-fatal
      }
    }
  }

  /**
   * Extract a bounded sample of attribute VALUES from an OTLP JSON body. Only
   * the attribute value space matters for cardinality; we never persist the
   * values, and stop at MAX_SAMPLE_PER_BATCH to keep this O(batch-bounded).
   */
  private extractAttributeValues(body: unknown): string[] {
    const out: string[] = [];
    if (!body || typeof body !== "object") return out;

    const resourceKeys = [
      "resourceMetrics",
      "resourceSpans",
      "resourceLogs",
    ];
    const push = (v: unknown): boolean => {
      if (out.length >= MAX_SAMPLE_PER_BATCH) return false;
      if (v == null) return true;
      const s =
        typeof v === "string"
          ? v
          : typeof v === "number" || typeof v === "boolean"
            ? String(v)
            : "";
      if (s) out.push(s);
      return true;
    };
    const collectAttrs = (attrs: unknown): boolean => {
      if (!Array.isArray(attrs)) return true;
      for (const a of attrs) {
        const av = (a as Record<string, unknown>)?.value as
          | Record<string, unknown>
          | undefined;
        const val =
          av?.stringValue ?? av?.intValue ?? av?.doubleValue ?? av?.boolValue;
        if (!push(val)) return false;
      }
      return true;
    };

    const rec = body as Record<string, unknown>;
    for (const rk of resourceKeys) {
      const groups = rec[rk];
      if (!Array.isArray(groups)) continue;
      for (const g of groups) {
        const grp = g as Record<string, unknown>;
        const resource = grp.resource as Record<string, unknown> | undefined;
        if (!collectAttrs(resource?.attributes)) return out;
        // Scope-level datapoint attributes (bounded scan).
        const scopes =
          (grp.scopeMetrics as unknown[]) ??
          (grp.scopeSpans as unknown[]) ??
          (grp.scopeLogs as unknown[]) ??
          [];
        if (!Array.isArray(scopes)) continue;
        for (const sc of scopes) {
          const scope = sc as Record<string, unknown>;
          const items =
            (scope.metrics as unknown[]) ??
            (scope.spans as unknown[]) ??
            (scope.logRecords as unknown[]) ??
            [];
          if (!Array.isArray(items)) continue;
          for (const it of items) {
            if (!collectAttrs((it as Record<string, unknown>)?.attributes))
              return out;
            if (out.length >= MAX_SAMPLE_PER_BATCH) return out;
          }
        }
      }
    }
    return out;
  }
}
