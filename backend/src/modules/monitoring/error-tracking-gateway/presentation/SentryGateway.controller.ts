import {
  Controller,
  Post,
  Req,
  Res,
  Inject,
  HttpStatus,
} from "@nestjs/common";
import { ApiTags, ApiOperation, ApiExcludeEndpoint } from "@nestjs/swagger";
import type { Request, Response } from "express";
import { randomUUID } from "crypto";

import { parseEnvelope } from "../translators/parseEnvelope";
import { sentryEventToErrorEvent } from "../translators/sentryEventToErrorEvent";
import { sentrySessionToAggregate } from "../translators/sentrySessionToAggregate";
import { buildRateLimitHeader } from "../ratelimit/rateLimitHeader";
import {
  IErrorIngestPort,
  ERROR_INGEST_PORT,
} from "../ingest/IErrorIngestPort";
import {
  IDsnResolverPort,
  DSN_RESOLVER_PORT,
  ResolvedProject,
} from "../dsn/IDsnResolverPort";
import { IQuotaPort, QUOTA_PORT } from "../ratelimit/IQuotaPort";
import { Public } from "@/shared/security/route-security";

/**
 * Sentry-compatible ingest gateway (spec §14.3). DSN-authenticated (NO JWT) —
 * trust comes from the DSN public key, like Sentry's own relay. This is the
 * FOUNDATION: protocol parsing + auth + rate-limit shape are real; the live
 * NATS/ClickHouse write, the DSN DB lookup, quota enforcement and full
 * cross-SDK URL-shape compatibility are stubbed/deferred behind ports.
 */
@ApiTags("Error Tracking — Sentry Gateway")
@Controller("errors/ingest")
export class SentryGatewayController {
  constructor(
    @Inject(ERROR_INGEST_PORT) private readonly ingest: IErrorIngestPort,
    @Inject(DSN_RESOLVER_PORT) private readonly dsnResolver: IDsnResolverPort,
    @Inject(QUOTA_PORT) private readonly quota: IQuotaPort,
  ) {}

  /** Extract the DSN public key from X-Sentry-Auth, ?sentry_key=, or Authorization. */
  private resolveKey(req: Request): string | null {
    const auth =
      (req.headers["x-sentry-auth"] as string) ||
      (req.headers["authorization"] as string) ||
      "";
    const m = auth.match(/sentry_key=([a-f0-9]+)/i);
    if (m) return m[1];
    const q = (req.query as Record<string, unknown>)?.sentry_key;
    if (typeof q === "string") return q;
    return null;
  }

  private async authorize(req: Request): Promise<ResolvedProject | null> {
    const key = this.resolveKey(req);
    if (!key) return null;
    return this.dsnResolver.resolve(key);
  }

  private rawText(req: Request): string {
    const raw = (req as unknown as { rawBody?: Buffer | string }).rawBody;
    if (Buffer.isBuffer(raw)) return raw.toString("utf8");
    if (typeof raw === "string") return raw;
    const body = (req as { body?: unknown }).body;
    return typeof body === "string" ? body : "";
  }

  @Public("Sentry SDK ingest; handler verifies the DSN key")
  @Post("envelope")
  @ApiOperation({ summary: "Sentry envelope ingest (DSN-authenticated)" })
  async envelope(@Req() req: Request, @Res() res: Response): Promise<void> {
    const project = await this.authorize(req);
    if (!project) {
      res.status(HttpStatus.UNAUTHORIZED).json({ detail: "invalid or missing DSN key" });
      return;
    }

    const decision = await this.quota.check(project);
    if (decision.limited) {
      res
        .status(HttpStatus.TOO_MANY_REQUESTS)
        .set("Retry-After", String(decision.retryAfter))
        .set(
          "X-Sentry-Rate-Limits",
          buildRateLimitHeader([
            { retryAfter: decision.retryAfter, categories: ["error"], scope: "key" },
          ]),
        )
        .json({ detail: "rate limited" });
      return;
    }

    const env = parseEnvelope(this.rawText(req));
    if (!env) {
      res.status(HttpStatus.BAD_REQUEST).json({ detail: "malformed envelope" });
      return;
    }

    const events: unknown[] = [];
    for (const item of env.items) {
      // Unknown item types are accepted-and-dropped (protocol-forward-compatible).
      if (item.type === "event") {
        events.push(sentryEventToErrorEvent(item.payload as Record<string, unknown>));
      } else if (item.type === "session") {
        // Sessions feed release-health aggregates (not error events).
        sentrySessionToAggregate(item.payload as Record<string, unknown>);
      }
    }

    if (events.length > 0)
      await this.ingest.ingest(events, {
        tenantId: project.tenantId,
        projectId: project.projectId,
      });

    const id = String((env.header as { event_id?: unknown })?.event_id ?? randomUUID());
    res.status(HttpStatus.OK).json({ id });
  }

  @Public("Sentry SDK ingest; handler verifies the DSN key")
  @Post("store")
  @ApiExcludeEndpoint()
  async store(@Req() req: Request, @Res() res: Response): Promise<void> {
    const project = await this.authorize(req);
    if (!project) {
      res.status(HttpStatus.UNAUTHORIZED).json({ detail: "invalid or missing DSN key" });
      return;
    }

    const decision = await this.quota.check(project);
    if (decision.limited) {
      res
        .status(HttpStatus.TOO_MANY_REQUESTS)
        .set("Retry-After", String(decision.retryAfter))
        .set(
          "X-Sentry-Rate-Limits",
          buildRateLimitHeader([
            { retryAfter: decision.retryAfter, categories: ["error"], scope: "key" },
          ]),
        )
        .json({ detail: "rate limited" });
      return;
    }

    const body = (req as { body?: unknown }).body;
    const event =
      body && typeof body === "object"
        ? (body as Record<string, unknown>)
        : (() => {
            try {
              return JSON.parse(this.rawText(req)) as Record<string, unknown>;
            } catch {
              return null;
            }
          })();

    if (!event) {
      res.status(HttpStatus.BAD_REQUEST).json({ detail: "malformed event" });
      return;
    }

    await this.ingest.ingest([sentryEventToErrorEvent(event)], {
      tenantId: project.tenantId,
      projectId: project.projectId,
    });
    const id = String((event as { event_id?: unknown }).event_id ?? randomUUID());
    res.status(HttpStatus.OK).json({ id });
  }
}
