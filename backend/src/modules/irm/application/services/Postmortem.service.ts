import {
  Injectable,
  Inject,
  Logger,
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource, QueryFailedError } from "typeorm";
import { PostmortemNotificationService } from "./PostmortemNotification.service";
import {
  POSTMORTEM_REPOSITORY,
  IPostmortemRepository,
  FindPostmortemsOptions,
  RCA_ANALYSIS_REPOSITORY,
  IRcaAnalysisRepository,
  ALERT_INSTANCE_REPOSITORY,
  IAlertInstanceRepository,
  RcaAnalysisStatus,
  Postmortem,
  PostmortemTimelineEntry,
  type AlertInstance,
} from "../../domain";

/**
 * Default minimum firing duration before an auto postmortem draft is created.
 * Overridable per deployment via the POSTMORTEM_AUTO_DRAFT_MIN_FIRING_MS env var
 * (read in the constructor). 5 minutes by default so meaningful incidents draft
 * without waiting a quarter hour.
 */
export const POSTMORTEM_AUTO_DRAFT_MIN_FIRING_MS = 5 * 60 * 1000;

/**
 * True when `err` is the Postgres unique-violation (SQLSTATE 23505) on the
 * partial unique index UQ_postmortems_incident — a postmortem already exists
 * for this incident. Under concurrent AlertResolved deliveries two auto-drafts
 * can race past the findByIncidentId guard; the loser's INSERT hits this. It is
 * an expected, benign outcome (the draft exists), NOT a failure to log as ERROR.
 */
function isDuplicatePostmortem(err: unknown): boolean {
  if (!(err instanceof QueryFailedError)) return false;
  const driver = err.driverError as
    | { code?: string; constraint?: string }
    | undefined;
  return (
    driver?.code === "23505" &&
    (driver.constraint === undefined ||
      driver.constraint === "UQ_postmortems_incident")
  );
}

/**
 * Postmortem lifecycle service.
 *
 * - autoDraftOnResolve(): fire-and-forget entry point used by the evaluation
 *   scheduler and the manual resolve endpoint. Never throws — failures are
 *   logged only so resolve flows can never be broken by postmortem drafting.
 * - CRUD + review lifecycle (submit/publish) for the Postmortems controller.
 * - syncRootCause(): pulls the latest completed RCA content into rootCause.
 */
@Injectable()
export class PostmortemService {
  private readonly logger = new Logger(PostmortemService.name);
  private readonly autoDraftMinFiringMs: number;

  constructor(
    @Inject(POSTMORTEM_REPOSITORY)
    private readonly postmortemRepository: IPostmortemRepository,
    @Inject(RCA_ANALYSIS_REPOSITORY)
    private readonly rcaRepository: IRcaAnalysisRepository,
    @Inject(ALERT_INSTANCE_REPOSITORY)
    private readonly alertInstanceRepository: IAlertInstanceRepository,
    private readonly postmortemNotificationService: PostmortemNotificationService,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    config: ConfigService,
  ) {
    const configured = Number(
      config.get<string>("POSTMORTEM_AUTO_DRAFT_MIN_FIRING_MS"),
    );
    this.autoDraftMinFiringMs =
      Number.isFinite(configured) && configured >= 0
        ? configured
        : POSTMORTEM_AUTO_DRAFT_MIN_FIRING_MS;
  }

  /**
   * Auto-create a draft postmortem when an incident that was firing at least
   * POSTMORTEM_AUTO_DRAFT_MIN_FIRING_MS gets resolved. Guards:
   * - incident must belong to the organization
   * - firing duration >= 15 minutes
   * - no existing (non-deleted) postmortem for the incident
   *
   * Never throws — returns the created draft or null.
   */
  async autoDraftOnResolve(
    incidentId: string,
    organizationId: string,
  ): Promise<Postmortem | null> {
    try {
      const instance = await this.alertInstanceRepository.findById(incidentId);
      if (!instance || instance.getOrganizationId() !== organizationId) {
        return null;
      }

      const endTime =
        instance.getResolvedAt() ??
        instance.getEndsAt() ??
        new Date();
      const firingMs = endTime.getTime() - instance.getStartsAt().getTime();
      if (firingMs < this.autoDraftMinFiringMs) {
        this.logger.debug(
          `Postmortem auto-draft skipped for incident ${incidentId} — firing duration ${Math.round(firingMs / 1000)}s below threshold`,
        );
        return null;
      }

      const existing = await this.postmortemRepository.findByIncidentId(
        incidentId,
      );
      if (existing) {
        this.logger.debug(
          `Postmortem auto-draft skipped for incident ${incidentId} — postmortem already exists`,
        );
        return null;
      }

      // THEME DEDUP: sibling incidents of the same alert theme (same rule,
      // same fingerprint — e.g. 'Host High CPU Load' firing on many hosts)
      // resolve together; only ONE postmortem may exist per theme wave.
      // Look up siblings' recent resolved instances and skip when any of
      // them already produced a postmortem.
      const siblingIds = await this.findSiblingIncidentIds(instance);
      if (siblingIds.length > 0) {
        const covered = await this.postmortemRepository.findByIncidentIds([
          incidentId,
          ...siblingIds,
        ]);
        if (covered.length > 0) {
          this.logger.debug(
            `Postmortem auto-draft skipped for incident ${incidentId} — theme already covered by postmortem ${covered[0].getId()}`,
          );
          return null;
        }
      }

      // created_by_id is a NOT-NULL uuid FK to users — the literal "system" threw
      // "invalid input syntax for type uuid". Resolve a real creator for the org
      // (its earliest user); a system-triggered draft is attributed to that user.
      // Skip the draft if the org has no users (created_by cannot be null).
      const creatorRows = (await this.dataSource.query(
        `SELECT id FROM users WHERE organization_id = $1 LIMIT 1`,
        [organizationId],
      )) as Array<{ id: string }>;
      const createdById = creatorRows[0]?.id;
      if (!createdById) {
        this.logger.warn(
          `Skipping auto postmortem for incident ${incidentId}: no user for org ${organizationId}`,
        );
        return null;
      }

      const postmortem = Postmortem.create({
        incidentId,
        organizationId,
        title: `Postmortem: ${instance.getTitle()}`,
        createdById,
        fingerprint: instance.getFingerprint(),
        summary: instance.getDescription(),
        impact: instance.getImpactedResources().length
          ? `Impacted resources: ${instance.getImpactedResources().join(", ")}`
          : undefined,
        detection: this.buildDetectionSummary(instance),
        response: instance.getResolution(),
        timeline: this.buildTimeline(instance),
      });

      // Link the latest completed RCA when present so rootCause starts filled.
      const rca = await this.rcaRepository.findByIncidentId(incidentId);
      if (rca && rca.getStatus() === RcaAnalysisStatus.COMPLETED) {
        postmortem.syncFromRca(rca);
      }

      try {
        await this.postmortemRepository.save(postmortem);
      } catch (saveError) {
        // Race backstop: concurrent AlertResolved deliveries for the SAME
        // incident can both pass the findByIncidentId guard above, then both
        // INSERT — the loser violates the partial unique UQ_postmortems_incident.
        // A draft already exists, so this is the correct idempotent outcome:
        // swallow it quietly (no ERROR log, no duplicate notification).
        if (isDuplicatePostmortem(saveError)) {
          this.logger.debug(
            `Postmortem auto-draft skipped for incident ${incidentId} — drafted concurrently by a sibling resolve`,
          );
          return null;
        }
        throw saveError;
      }
      this.logger.log(
        `Auto-drafted postmortem ${postmortem.getId()} for incident ${incidentId} (fired ${Math.round(firingMs / 60000)}m)`,
      );
      // Fire-and-forget: notify on-call via the alert channels + email template.
      void this.postmortemNotificationService.notifyDraftCreated(
        postmortem,
        instance,
      );
      return postmortem;
    } catch (error) {
      // Fire-and-forget contract: log-only failures, never break resolution.
      this.logger.error(
        `Postmortem auto-draft failed for incident ${incidentId}: ${
          error instanceof Error ? error.message : "unknown error"
        }`,
        error instanceof Error ? error.stack : undefined,
      );
      return null;
    }
  }

  /** Manually create a postmortem from an incident. */
  async createFromIncident(
    incident: AlertInstance,
    userId: string,
  ): Promise<Postmortem> {
    const existing = await this.postmortemRepository.findByIncidentId(
      incident.getId(),
    );
    if (existing) {
      throw new ConflictException(
        "A postmortem already exists for this incident",
      );
    }

    const postmortem = Postmortem.create({
      incidentId: incident.getId(),
      organizationId: incident.getOrganizationId(),
      title: `Postmortem: ${incident.getTitle()}`,
      createdById: userId,
      fingerprint: incident.getFingerprint(),
      summary: incident.getDescription(),
      detection: this.buildDetectionSummary(incident),
      response: incident.getResolution(),
      timeline: this.buildTimeline(incident),
    });

    const rca = await this.rcaRepository.findByIncidentId(incident.getId());
    if (rca && rca.getStatus() === RcaAnalysisStatus.COMPLETED) {
      postmortem.syncFromRca(rca);
    }

    await this.postmortemRepository.save(postmortem);
    // Fire-and-forget: notify on-call via the alert channels + email template.
    void this.postmortemNotificationService.notifyDraftCreated(
      postmortem,
      incident,
    );
    return postmortem;
  }

  /**
   * Sibling incidents of the same THEME: same alert rule AND same
   * fingerprint (rule + labels), resolved in the last 24h. These represent
   * one logical incident wave — only one postmortem should exist for it.
   */
  private async findSiblingIncidentIds(instance: AlertInstance): Promise<string[]> {
    try {
      const ruleId = instance.getAlertRuleId();
      const fingerprint = instance.getFingerprint();
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const siblings = await this.alertInstanceRepository.findSiblingsByFingerprint(
        ruleId,
        fingerprint,
        since,
      );
      return siblings.map((s) => s.getId()).filter((id) => id !== instance.getId());
    } catch (err) {
      this.logger.warn(
        `Sibling lookup failed for theme dedup: ${err instanceof Error ? err.message : err}`,
      );
      return [];
    }
  }

  async getById(id: string, organizationId: string): Promise<Postmortem> {
    const postmortem = await this.postmortemRepository.findById(id);
    if (!postmortem || postmortem.getOrganizationId() !== organizationId) {
      throw new NotFoundException("Postmortem not found");
    }
    return postmortem;
  }

  /** Latest postmortem for an incident, or null when none exists. */
  async getByIncidentId(incidentId: string): Promise<Postmortem | null> {
    return this.postmortemRepository.findByIncidentId(incidentId);
  }

  async list(
    organizationId: string,
    options: FindPostmortemsOptions = {},
  ): Promise<{ items: Postmortem[]; total: number }> {
    return this.postmortemRepository.findByOrganization(
      organizationId,
      options,
    );
  }

  async update(
    id: string,
    organizationId: string,
    fields: Parameters<Postmortem["update"]>[0],
  ): Promise<Postmortem> {
    const postmortem = await this.getById(id, organizationId);
    postmortem.update(fields);
    await this.postmortemRepository.save(postmortem);
    return postmortem;
  }

  async toggleActionItem(
    id: string,
    organizationId: string,
    index: number,
  ): Promise<Postmortem> {
    const postmortem = await this.getById(id, organizationId);
    postmortem.toggleActionItem(index);
    await this.postmortemRepository.save(postmortem);
    return postmortem;
  }

  async submitForReview(
    id: string,
    organizationId: string,
  ): Promise<Postmortem> {
    const postmortem = await this.getById(id, organizationId);
    postmortem.submitForReview();
    await this.postmortemRepository.save(postmortem);
    return postmortem;
  }

  async publish(
    id: string,
    organizationId: string,
    reviewedById?: string,
  ): Promise<Postmortem> {
    const postmortem = await this.getById(id, organizationId);
    postmortem.publish(reviewedById);
    await this.postmortemRepository.save(postmortem);
    return postmortem;
  }

  /** Revert a published postmortem to in_review so it can be edited again. */
  async unpublish(id: string, organizationId: string): Promise<Postmortem> {
    const postmortem = await this.getById(id, organizationId);
    postmortem.unpublish();
    await this.postmortemRepository.save(postmortem);
    return postmortem;
  }

  async remove(id: string, organizationId: string): Promise<void> {
    const postmortem = await this.getById(id, organizationId);
    if (postmortem.isPublished()) {
      throw new ForbiddenException("Cannot delete a published postmortem");
    }
    await this.postmortemRepository.delete(postmortem.getId());
  }

  /**
   * Pull the latest completed RCA's content into the postmortem's rootCause
   * field (and link rcaAnalysisId). No-op when no completed RCA exists.
   */
  async syncRootCause(
    postmortemId: string,
    organizationId: string,
  ): Promise<Postmortem> {
    const postmortem = await this.getById(postmortemId, organizationId);

    // 1) Exact match: the RCA generated for THIS incident's per-firing id.
    let rca = await this.rcaRepository.findByIncidentId(
      postmortem.getIncidentId(),
    );

    // 2) Fingerprint fallback: an alert that fires repeatedly produces a new
    //    alert_instance (incident) id per firing, so the completed RCA — which
    //    may have been generated from a sibling firing (e.g. via the AI
    //    chatbox) — can be linked to a DIFFERENT incident id than this
    //    postmortem's. The fingerprint (rule + labels) is stable across
    //    firings and stored on both sides, so match on it when the exact
    //    incident-id lookup misses or is not yet completed.
    if (!rca || rca.getStatus() !== RcaAnalysisStatus.COMPLETED) {
      const fingerprint = postmortem.getFingerprint();
      if (fingerprint) {
        const byFingerprint = await this.rcaRepository.findByFingerprint(
          organizationId,
          fingerprint,
        );
        if (
          byFingerprint &&
          byFingerprint.getStatus() === RcaAnalysisStatus.COMPLETED
        ) {
          rca = byFingerprint;
        }
      }
    }

    if (!rca || rca.getStatus() !== RcaAnalysisStatus.COMPLETED) {
      throw new ConflictException(
        "No completed RCA analysis available for this incident",
      );
    }

    postmortem.syncFromRca(rca);
    await this.postmortemRepository.save(postmortem);
    return postmortem;
  }

  /** How the incident was detected, from the instance's own metadata. */
  private buildDetectionSummary(instance: AlertInstance): string {
    const parts = [
      `Detected by alert "${instance.getTitle()}" (severity ${instance.getSeverity()})`,
      `fired at ${instance.getStartsAt().toISOString()}`,
      `when value ${instance.getCurrentValue()} crossed threshold ${instance.getThreshold()}`,
    ];
    const query = instance.getQuery();
    if (query) {
      parts.push(`query: ${query}`);
    }
    return parts.join(" ");
  }

  /**
   * Timeline pre-filled from the instance value history + lifecycle events.
   * Bounded to a compact set of entries (first/peak samples) so the jsonb
   * stays readable rather than mirroring every evaluation tick.
   */
  private buildTimeline(instance: AlertInstance): PostmortemTimelineEntry[] {
    const entries: PostmortemTimelineEntry[] = [];

    entries.push({
      ts: instance.getStartsAt().toISOString(),
      event: `Alert fired — value ${instance.getCurrentValue()} vs threshold ${instance.getThreshold()}`,
    });

    // Evidence chain: the captured snapshot chart is part of the digital
    // record — record its URL as a timeline entry so the postmortem keeps
    // the graphic evidence even after the incident row is archived.
    const snapshotUrl = instance.getSnapshotUrl();
    if (snapshotUrl) {
      entries.push({
        ts: instance.getStartsAt().toISOString(),
        event: `Evidence: alert snapshot chart captured (${snapshotUrl})`,
      });
    }

    const history = instance.getValueHistory();
    if (history.length > 0) {
      let peak = history[0];
      for (const sample of history) {
        if (sample.value > peak.value) peak = sample;
      }
      if (peak.ts !== instance.getStartsAt().toISOString()) {
        entries.push({
          ts: peak.ts,
          event: `Peak observed value ${peak.value}`,
        });
      }
    }

    if (instance.getAcknowledgedAt()) {
      entries.push({
        ts: instance.getAcknowledgedAt()!.toISOString(),
        event: `Acknowledged by ${instance.getAcknowledgedBy() ?? "unknown"}` +
          (instance.getAcknowledgeComment()
            ? ` — ${instance.getAcknowledgeComment()}`
            : ""),
      });
    }

    const resolvedAt = instance.getResolvedAt() ?? instance.getEndsAt();
    if (resolvedAt) {
      entries.push({
        ts: resolvedAt.toISOString(),
        event: `Resolved by ${instance.getResolvedBy() ?? "system"}` +
          (instance.getResolution() ? ` — ${instance.getResolution()}` : ""),
      });
    }

    entries.sort((a, b) => Date.parse(a.ts) - Date.parse(b.ts));
    return entries;
  }
}
