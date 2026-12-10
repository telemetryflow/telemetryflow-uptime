import {
  Controller,
  Post,
  Req,
  Headers,
  HttpCode,
  UnauthorizedException,
  Logger,
  Inject,
} from "@nestjs/common";
import { ApiTags, ApiOperation, ApiResponse, ApiExcludeEndpoint } from "@nestjs/swagger";
import { CommandBus } from "@nestjs/cqrs";

import { verifySentrySignature } from "../../crypto/verifySentrySignature";
import { LinkSentryIssueCommand } from "../../application/commands";
import {
  ISentryIntegrationRepository,
  SENTRY_INTEGRATION_REPOSITORY,
} from "../../domain/repositories/ISentryIntegrationRepository";
import {
  IErrorEventReadRepository,
  ERROR_EVENT_READ_REPOSITORY,
} from "../../domain/repositories/IErrorEventReadRepository";
import { Public } from "@/shared/security/route-security";

/**
 * Sentry Integration webhook receiver (spec §14.2, D4). UNAUTHENTICATED — no
 * JwtAuthGuard: Sentry calls it directly. Trust is established by the
 * HMAC-SHA256 signature over the raw body (sentry-hook-signature), which also
 * identifies the tenant (the integration whose secret validates the signature).
 *
 * The global `api/v2` prefix applies, so the route is
 * POST /api/v2/errors/integrations/sentry/webhook.
 *
 * Flow: verify signature -> map Sentry project slug to a TFO project ->
 * resolve the TFO issue via trace_id -> append the Sentry link (idempotent).
 * Unknown/unsupported actions are accepted and dropped with 200 (spec §15
 * "unknown items accepted and dropped").
 */
@ApiTags("Error Tracking")
@Controller("errors/integrations/sentry")
export class SentryWebhookController {
  private readonly logger = new Logger(SentryWebhookController.name);

  // Resources we act on; anything else is accepted-and-dropped.
  private static readonly ACTED_RESOURCES = new Set(["issue", "event_alert", "error"]);

  constructor(
    private readonly commandBus: CommandBus,
    @Inject(SENTRY_INTEGRATION_REPOSITORY)
    private readonly integrations: ISentryIntegrationRepository,
    @Inject(ERROR_EVENT_READ_REPOSITORY)
    private readonly events: IErrorEventReadRepository,
  ) {}

  @Public("third-party webhook; handler verifies the sender")
  @Post("webhook")
  @HttpCode(200)
  @ApiExcludeEndpoint()
  @ApiOperation({ summary: "Sentry Integration webhook (HMAC-signed, unauthenticated)" })
  @ApiResponse({ status: 200, description: "Processed or accepted-and-dropped" })
  async webhook(
    @Req() req: any,
    @Headers("sentry-hook-signature") signature: string | undefined,
    @Headers("sentry-hook-resource") resource: string | undefined,
  ): Promise<{ linked: boolean; reason?: string }> {
    // Exact bytes Sentry signed (express.json verify stores them on rawBody).
    // RUNTIME-VERIFY: if rawBody is ever unavailable, the JSON.stringify
    // fallback is NOT byte-exact and signatures will fail — dedicated raw-body
    // middleware for this route would then be required.
    const rawBody: Buffer | string =
      req?.rawBody instanceof Buffer
        ? req.rawBody
        : JSON.stringify(req?.body ?? {});

    // Identify the tenant by the integration whose secret verifies the sig.
    const enabled = await this.integrations.findAllEnabled();
    const integration = enabled.find((i) =>
      verifySentrySignature(rawBody, signature, i.webhookSecret),
    );
    if (!integration) {
      throw new UnauthorizedException("Invalid Sentry webhook signature");
    }

    if (!resource || !SentryWebhookController.ACTED_RESOURCES.has(resource)) {
      return { linked: false, reason: "unsupported_resource" };
    }

    const payload = this.parseBody(req?.body, rawBody);
    const extracted = this.extract(payload);
    if (!extracted.sentryIssueId || !extracted.sentryUrl) {
      return { linked: false, reason: "incomplete_payload" };
    }

    // Project slug must map to a TFO project the integration owns.
    const projectMap = integration.projectMap ?? {};
    if (
      extracted.projectSlug &&
      Object.keys(projectMap).length > 0 &&
      !projectMap[extracted.projectSlug]
    ) {
      return { linked: false, reason: "unmapped_project" };
    }

    // Link OTLP ↔ Sentry via trace_id (spec §14.2).
    if (!extracted.traceId) {
      return { linked: false, reason: "no_trace_id" };
    }
    const issueId = await this.events.findIssueIdByTrace(
      integration.tenantId,
      extracted.traceId,
    );
    if (!issueId) {
      return { linked: false, reason: "no_matching_issue" };
    }

    const result = (await this.commandBus.execute(
      new LinkSentryIssueCommand(
        integration.tenantId,
        issueId,
        extracted.sentryIssueId,
        extracted.sentryUrl,
      ),
    )) as { linked: boolean };

    this.logger.debug(
      `Sentry webhook (${resource}) -> issue ${issueId} linked=${result?.linked}`,
    );
    return { linked: Boolean(result?.linked) };
  }

  private parseBody(body: unknown, rawBody: Buffer | string): Record<string, any> {
    if (body && typeof body === "object") return body as Record<string, any>;
    try {
      const text = typeof rawBody === "string" ? rawBody : rawBody.toString("utf8");
      return JSON.parse(text) as Record<string, any>;
    } catch {
      return {};
    }
  }

  /** Tolerant extraction across the `issue` and `event_alert` payload shapes. */
  private extract(payload: Record<string, any>): {
    projectSlug: string | null;
    sentryIssueId: string | null;
    sentryUrl: string | null;
    title: string | null;
    traceId: string | null;
  } {
    const data = (payload?.data ?? {}) as Record<string, any>;
    const issue = (data?.issue ?? {}) as Record<string, any>;
    const event = (data?.event ?? {}) as Record<string, any>;

    const project = issue?.project ?? event?.project ?? {};
    const projectSlug =
      (typeof project === "object" ? project?.slug : undefined) ??
      (typeof event?.project === "string" ? event.project : undefined) ??
      null;

    const sentryIssueId = issue?.id ?? event?.issue_id ?? null;
    const sentryUrl =
      issue?.web_url ?? event?.web_url ?? event?.issue_url ?? null;
    const title = issue?.title ?? event?.title ?? null;

    let traceId: string | null =
      event?.contexts?.trace?.trace_id ?? issue?.trace_id ?? null;
    if (!traceId && Array.isArray(event?.tags)) {
      const tag = (event.tags as unknown[]).find(
        (t) => Array.isArray(t) && (t as unknown[])[0] === "trace",
      ) as [string, string] | undefined;
      if (tag) traceId = tag[1] ?? null;
    }

    return {
      projectSlug: projectSlug ? String(projectSlug) : null,
      sentryIssueId: sentryIssueId ? String(sentryIssueId) : null,
      sentryUrl: sentryUrl ? String(sentryUrl) : null,
      title: title ? String(title) : null,
      traceId: traceId ? String(traceId) : null,
    };
  }
}
