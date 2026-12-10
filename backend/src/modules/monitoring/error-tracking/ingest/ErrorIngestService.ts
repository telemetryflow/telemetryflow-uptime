import { Inject, Injectable, Logger } from "@nestjs/common";
import { EventBus } from "@nestjs/cqrs";

import {
  IErrorIssueRepository,
  ERROR_ISSUE_REPOSITORY,
} from "../domain/repositories/IErrorIssueRepository";
import {
  IErrorEventWriteRepository,
  ERROR_EVENT_WRITE_REPOSITORY,
  ErrorEventInsertRow,
} from "../domain/repositories/IErrorEventWriteRepository";
import { ErrorEventIngestedEvent, IssueRegressedEvent } from "../domain/events";
import { IErrorIngestPort, IngestContext } from "../../error-tracking-gateway/ingest/IErrorIngestPort";
import { NativeErrorEvent, ParsedFrame } from "./types";
import { OtlpExceptionInput, extractException } from "./exceptionExtractor";
import { buildNativeErrorEvent, deriveTitle, deriveCulprit } from "./errorEventBuilder";
import { computeFingerprint, FINGERPRINT_VERSION } from "./fingerprint";
import { SymbolicateEventService } from "../symbolication/SymbolicateEventService";
import {
  looksLikeJs,
  parsedToMinified,
  applySymbolication,
} from "./frameSymbolication";

/**
 * The superset of event fields the persistence step needs. Both the native
 * builder (NativeErrorEvent) and the gateway translator (MappedErrorEvent)
 * structurally satisfy it; optional fields are normalized in persist().
 */
export interface IngestableEvent {
  event_id: string;
  source: string;
  level: string;
  exception_type: string;
  exception_message: string;
  handled: boolean;
  frames: ParsedFrame[];
  stacktrace_raw: string;
  exception_chain: string;
  symbolicated: boolean;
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
  timestamp?: string;
  k8s_namespace?: string;
  k8s_pod?: string;
  fingerprint?: string;
  fingerprint_version?: number;
}

/**
 * ErrorIngestService — the native OTLP → Error Event write path (Gate 1,
 * spec §5/§6/§7). It is also the real binding for the gateway's
 * IErrorIngestPort, so Sentry-protocol events and native OTLP exceptions share
 * ONE grouping + write + event-publish path.
 *
 * Flow per event: compute/confirm fingerprint → upsert the owning issue in
 * PostgreSQL (group, create-on-first-sight, regress-if-resolved) → append the
 * event to ClickHouse `error_events` → publish ErrorEventIngested (and
 * IssueRegressed on a flip) over the EventBus (NATS `errors.raw.{tenant}`).
 *
 * RUNTIME-VERIFY (backend/CLAUDE.md): the CH insert + PG upsert compile but have
 * not run against a live cluster this session. The EventBus publish is the repo
 * standard cross-module boundary (used by UpdateIssue.handler).
 */
@Injectable()
export class ErrorIngestService implements IErrorIngestPort {
  private readonly logger = new Logger(ErrorIngestService.name);

  constructor(
    @Inject(ERROR_ISSUE_REPOSITORY)
    private readonly issues: IErrorIssueRepository,
    @Inject(ERROR_EVENT_WRITE_REPOSITORY)
    private readonly events: IErrorEventWriteRepository,
    private readonly eventBus: EventBus,
    private readonly symbolicate: SymbolicateEventService,
  ) {}

  /**
   * Native OTLP path: extract exceptions from flattened OTLP span-event / log
   * inputs and persist them. Non-error inputs (no exception signal) are dropped.
   */
  async ingestOtlp(
    inputs: OtlpExceptionInput[],
    context: IngestContext,
  ): Promise<{ accepted: number }> {
    const built: NativeErrorEvent[] = [];
    for (const input of inputs) {
      const raw = extractException(input);
      if (raw) built.push(buildNativeErrorEvent(raw));
    }
    let accepted = 0;
    for (const ev of built) {
      if (await this.persist(ev, context)) accepted++;
    }
    return { accepted };
  }

  /**
   * Gateway port: translated Sentry events (MappedErrorEvent) arrive here with
   * the DSN-resolved tenant/project context. Without context the events cannot
   * be attributed, so they are dropped (counted as 0).
   */
  async ingest(
    events: unknown[],
    context?: IngestContext,
  ): Promise<{ accepted: number }> {
    if (!context) {
      this.logger.warn("ingest() called without tenant/project context — dropping batch");
      return { accepted: 0 };
    }
    let accepted = 0;
    for (const raw of events) {
      const ev = raw as IngestableEvent;
      if (!ev || typeof ev !== "object") continue;
      if (await this.persist(ev, context)) accepted++;
    }
    return { accepted };
  }

  /** Group, write and announce a single event. Returns false on failure. */
  private async persist(
    ev: IngestableEvent,
    context: IngestContext,
  ): Promise<boolean> {
    try {
      const fingerprint =
        ev.fingerprint ??
        computeFingerprint(ev.exception_type, ev.exception_message, ev.frames).fingerprint;
      const fingerprintVersion = ev.fingerprint_version ?? FINGERPRINT_VERSION;

      const upsert = await this.issues.upsertForFingerprint({
        tenantId: context.tenantId,
        projectId: context.projectId,
        fingerprint,
        fingerprintVersion,
        title: deriveTitle(ev),
        culprit: deriveCulprit(ev),
        level: ev.level,
        release: ev.release,
      });

      const sym = await this.maybeSymbolicate(ev, context);

      const row: ErrorEventInsertRow = {
        tenant_id: context.tenantId,
        workspace_id: context.workspaceId ?? "",
        project_id: context.projectId,
        issue_id: upsert.issueId,
        event_id: ev.event_id,
        source: ev.source as NativeErrorEvent["source"],
        fingerprint,
        fingerprint_version: fingerprintVersion,
        level: ev.level as NativeErrorEvent["level"],
        timestamp: ev.timestamp ?? new Date().toISOString(),
        service: ev.service,
        environment: ev.environment,
        release: ev.release,
        commit_sha: ev.commit_sha,
        exception_type: ev.exception_type,
        exception_message: ev.exception_message,
        handled: ev.handled,
        frames: sym.frames,
        stacktrace_raw: ev.stacktrace_raw,
        exception_chain: ev.exception_chain,
        symbolicated: sym.symbolicated,
        trace_id: ev.trace_id,
        span_id: ev.span_id,
        transaction: ev.transaction,
        user_id_hash: ev.user_id_hash,
        host: ev.host,
        k8s_namespace: ev.k8s_namespace ?? "",
        k8s_pod: ev.k8s_pod ?? "",
        sdk_name: ev.sdk_name,
        tags: ev.tags,
      };

      await this.events.insertEvents([row]);

      this.eventBus.publish(
        new ErrorEventIngestedEvent(
          context.tenantId,
          context.projectId,
          upsert.issueId,
          ev.event_id,
          fingerprint,
          ev.level,
          ev.release,
          ev.source,
          upsert.created,
        ),
      );

      if (upsert.regressed) {
        this.eventBus.publish(
          new IssueRegressedEvent(upsert.issueId, context.tenantId, null, ev.release || null),
        );
      }

      return true;
    } catch (error) {
      this.logger.error(
        `persist failed for event ${ev?.event_id}: ${(error as Error).message}`,
        (error as Error).stack,
      );
      return false;
    }
  }

  /**
   * Apply JS source-map symbolication to the event's frames on the write path
   * (spec §14.2), so stored frames carry original source positions. Gated to
   * JS-looking events with a release and not-already-symbolicated, so no repo
   * lookup happens for other languages. Failure-isolated: on ANY error the
   * event's original frames + flag are returned unchanged — symbolication must
   * never drop an event or its frames.
   */
  private async maybeSymbolicate(
    ev: IngestableEvent,
    context: IngestContext,
  ): Promise<{ frames: ParsedFrame[]; symbolicated: boolean }> {
    const original = ev.frames ?? [];
    if (
      original.length === 0 ||
      !ev.release ||
      ev.symbolicated ||
      !looksLikeJs(original, ev.sdk_name ?? "")
    ) {
      return { frames: original, symbolicated: ev.symbolicated };
    }

    try {
      const result = await this.symbolicate.symbolicateEvent(
        parsedToMinified(original),
        { tenantId: context.tenantId, release: ev.release },
      );
      return {
        frames: applySymbolication(original, result.frames),
        symbolicated: result.symbolicated || ev.symbolicated,
      };
    } catch (error) {
      this.logger.warn(
        `symbolication skipped for event ${ev?.event_id}: ${(error as Error).message}`,
      );
      return { frames: original, symbolicated: ev.symbolicated };
    }
  }
}
