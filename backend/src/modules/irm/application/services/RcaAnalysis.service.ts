import { Injectable, Inject, Logger } from "@nestjs/common";
import {
  RCA_ANALYSIS_REPOSITORY,
  IRcaAnalysisRepository,
  ALERT_INSTANCE_REPOSITORY,
  IAlertInstanceRepository,
  RcaAnalysis,
  RcaAnalysisStatus,
  RcaAnalysisType,
  type AlertInstance,
} from "../../domain";
import { InsightGeneratorService } from "@/modules/llm/application/services/InsightGenerator.service";
import { EmailService } from "@/modules/notification/domain/services/EmailService";
import { NotificationChannelService } from "@/modules/alerting/application/services/NotificationChannel.service";

/**
 * Generates and persists LLM root-cause analyses (RCA) for alert incidents.
 *
 * Wired to the LLM module's InsightGeneratorService: the incident's context
 * (labels, rule name, severity, value history, related events) is summarized
 * into the insight prompt so the model reasons over REAL incident data.
 *
 * Generation never throws to the caller — failures are recorded on the
 * RcaAnalysis row (status=failed) and logged, so fire-and-forget callers
 * (scheduler, notifications) can safely ignore the returned promise.
 */
@Injectable()
export class RcaAnalysisService {
  private readonly logger = new Logger(RcaAnalysisService.name);

  constructor(
    @Inject(RCA_ANALYSIS_REPOSITORY)
    private readonly rcaRepository: IRcaAnalysisRepository,
    @Inject(ALERT_INSTANCE_REPOSITORY)
    private readonly instanceRepository: IAlertInstanceRepository,
    private readonly insightGenerator: InsightGeneratorService,
    private readonly emailService: EmailService,
    private readonly notificationChannelService: NotificationChannelService,
  ) {}

  /**
   * Generate (or return the existing) RCA for an incident.
   *
   * - Returns the existing analysis untouched when one is already completed
   *   or currently generating (dedupe guard for auto + manual triggers).
   * - Creates a fresh attempt when the previous one failed or none exists.
   */
  async generateForIncident(
    incidentId: string,
    organizationId: string,
    userId: string,
    trigger: "auto" | "manual",
  ): Promise<RcaAnalysis | null> {
    try {
      const instance = await this.instanceRepository.findById(incidentId);
      if (!instance || instance.getOrganizationId() !== organizationId) {
        this.logger.warn(
          `RCA generation skipped — incident ${incidentId} not found in organization`,
        );
        return null;
      }

      // Dedupe by ALERT FINGERPRINT first: identical alerts (even across
      // distinct incidents) share ONE RCA — no regeneration, no overwrite.
      const fingerprint = instance.getFingerprint();
      const byFingerprint = fingerprint
        ? await this.rcaRepository.findByFingerprint(organizationId, fingerprint)
        : null;
      if (
        byFingerprint &&
        (byFingerprint.getStatus() === RcaAnalysisStatus.COMPLETED ||
          byFingerprint.getStatus() === RcaAnalysisStatus.GENERATING)
      ) {
        return byFingerprint;
      }

      const existing = await this.rcaRepository.findByIncidentId(incidentId);
      if (
        existing &&
        (existing.getStatus() === RcaAnalysisStatus.COMPLETED ||
          existing.getStatus() === RcaAnalysisStatus.GENERATING)
      ) {
        return existing;
      }

      const rca = RcaAnalysis.create({
        incidentId,
        organizationId,
        fingerprint,
        analysisType:
          trigger === "auto" ? RcaAnalysisType.AUTO : RcaAnalysisType.MANUAL,
      });
      rca.markGenerating();
      await this.rcaRepository.save(rca);

      const contextPrompt = this.buildIncidentContext(instance);

      const result = await this.insightGenerator.generateInsight({
        organizationId,
        userId,
        insightType: "root-cause",
        contextType: "alerts",
        contextId: incidentId,
        customPrompt: contextPrompt,
      });

      // Digital-record guarantee: the analysis content is APPENDED with the
      // recorded evidence chain (snapshot + lifecycle timestamps) captured at
      // generation time, so the RCA row is self-contained evidence even if
      // external URLs later expire.
      const evidenceBlock = this.buildEvidenceBlock(instance);
      rca.complete(`${result.insight}\n\n${evidenceBlock}`, result.model, {
        prompt: result.tokensUsed?.prompt,
        completion: result.tokensUsed?.completion,
      });
      await this.rcaRepository.save(rca);
      this.logger.log(
        `RCA ${rca.getId()} completed for incident ${incidentId} (model: ${result.model})`,
      );
      // Fire-and-forget: inform the on-call channels the analysis is ready.
      void this.notifyRcaCompleted(rca, instance);
      return rca;
    } catch (error) {
      const message = error instanceof Error ? error.message : "unknown error";
      this.logger.error(
        `RCA generation failed for incident ${incidentId}: ${message}`,
        error instanceof Error ? error.stack : undefined,
      );
      // Persist the failure on the row when we have one, never throw upward.
      try {
        const rca = await this.rcaRepository.findByIncidentId(incidentId);
        if (rca && rca.getStatus() === RcaAnalysisStatus.GENERATING) {
          rca.fail(message);
          await this.rcaRepository.save(rca);
          return rca;
        }
      } catch (persistError) {
        this.logger.error(
          `Failed to persist RCA failure for incident ${incidentId}: ${
            persistError instanceof Error
              ? persistError.message
              : "unknown error"
          }`,
        );
      }
      return null;
    }
  }

  /**
   * Latest RCA for an incident. Resolves by the incident's alert fingerprint
   * first (so all incidents sharing that fingerprint surface the SAME shared
   * RCA), falling back to a direct incident lookup for legacy rows.
   */
  async getByIncidentId(incidentId: string): Promise<RcaAnalysis | null> {
    const direct = await this.rcaRepository.findByIncidentId(incidentId);
    if (direct) return direct;
    const instance = await this.instanceRepository.findById(incidentId);
    const fingerprint = instance?.getFingerprint();
    if (fingerprint) {
      return this.rcaRepository.findByFingerprint(
        instance!.getOrganizationId(),
        fingerprint,
      );
    }
    return null;
  }

  /**
   * Persist an AI-chatbox conversation as a MANUAL Root Cause Analysis
   * (RCA) report for the incident. Dedupes: returns the existing analysis
   * untouched when one is already completed — chat saves never overwrite.
   */
  async saveChatboxAnalysis(
    incidentId: string,
    organizationId: string,
    userId: string,
    content: string,
    model?: string,
  ): Promise<RcaAnalysis | null> {
    try {
      if (!content || !content.trim()) {
        throw new Error("content is required");
      }
      const instance = await this.instanceRepository.findById(incidentId);
      if (!instance || instance.getOrganizationId() !== organizationId) {
        this.logger.warn(
          `Chatbox RCA save skipped — incident ${incidentId} not found in organization`,
        );
        return null;
      }

      // Dedupe by alert fingerprint first, then incident — identical alerts
      // share ONE RCA. When one already exists we OVERWRITE it with the latest
      // chat (regenerate), because a saved chat should always reflect the most
      // recent conversation. We deliberately overwrite rather than append: the
      // current chat can contradict earlier turns, so appending would produce a
      // longer, self-contradicting (hallucination-prone) report.
      const fingerprint = instance.getFingerprint();
      const existing =
        (fingerprint
          ? await this.rcaRepository.findByFingerprint(organizationId, fingerprint)
          : null) ?? (await this.rcaRepository.findByIncidentId(incidentId));

      // Stamp the REAL LLM model onto the report. The chat transcript path
      // never calls the LLM here, so it has no `result.model` — resolve the
      // org's default provider model and render "<surface> (<model-id>)"
      // (e.g. "tfo-assistant-chat (claude-opus-4-8)"). Falls back to the
      // surface label alone when no provider is configured.
      const surface = model?.trim() || "tfo-assistant-chat";
      let modelLabel = surface;
      try {
        const realModel =
          await this.insightGenerator.resolveDefaultModelId(organizationId);
        if (realModel && !surface.includes(realModel)) {
          modelLabel = `${surface} (${realModel})`;
        }
      } catch (resolveError) {
        this.logger.warn(
          `Chatbox RCA model resolution failed for incident ${incidentId}: ${
            resolveError instanceof Error
              ? resolveError.message
              : "unknown error"
          }`,
        );
      }

      if (existing) {
        // Refresh the existing report with the LATEST chat (overwrite).
        existing.complete(content, modelLabel, undefined);
        await this.rcaRepository.save(existing);
        this.logger.log(
          `Chatbox RCA ${existing.getId()} refreshed (overwritten with latest chat) for incident ${incidentId}`,
        );
        return existing;
      }

      const rca = RcaAnalysis.create({
        incidentId,
        organizationId,
        fingerprint,
        analysisType: RcaAnalysisType.MANUAL,
      });
      rca.markGenerating();
      await this.rcaRepository.save(rca);
      rca.complete(content, modelLabel, undefined);
      await this.rcaRepository.save(rca);
      this.logger.log(
        `Chatbox RCA ${rca.getId()} saved for incident ${incidentId}`,
      );
      return rca;
    } catch (error) {
      const message = error instanceof Error ? error.message : "unknown error";
      this.logger.error(
        `Chatbox RCA save failed for incident ${incidentId}: ${message}`,
      );
      try {
        const rca = await this.rcaRepository.findByIncidentId(incidentId);
        if (rca && rca.getStatus() === RcaAnalysisStatus.GENERATING) {
          rca.fail(message);
          await this.rcaRepository.save(rca);
        }
      } catch {
        /* ignore */
      }
      return null;
    }
  }

  /** Completed RCAs for an organization (newest first), paged. */
  async listCompleted(
    organizationId: string,
    options?: { page?: number; pageSize?: number },
  ): Promise<{ items: RcaAnalysis[]; total: number }> {
    return this.rcaRepository.findCompletedByOrganization(
      organizationId,
      options,
    );
  }

  /**
   * Summarize the incident's real state into a prompt extension: labels,
   * rule name, severity, value history and lifecycle events.
   */
  private buildIncidentContext(instance: AlertInstance): string {
    const lines: string[] = [
      "You are analyzing a specific alert incident. Focus your root cause analysis on THIS incident:",
      // Reporting standard: narrate with ABSOLUTE timestamps only. Relative
      // phrasing ("since 32 minutes ago until 2 minutes ago") is meaningless
      // once read outside the generation moment.
      "IMPORTANT: Always reference absolute timestamps in the format YYYY-MM-DD HH:mm:ss UTC. NEVER use relative time phrases such as 'minutes ago', 'hours ago', 'since X ago' or 'until X ago'.",
      `- Rule / title: ${instance.getTitle()}`,
      `- Severity: ${instance.getSeverity()} (priority ${instance
        .getPriority()
        .toString()})`,
      `- Description: ${instance.getDescription()}`,
      `- Current value: ${instance.getCurrentValue()} (threshold ${instance.getThreshold()})`,
      `- Fired at: ${instance.getStartsAt().toISOString()}`,
    ];

    if (instance.getEndsAt()) {
      lines.push(
        `- Ended at: ${instance.getEndsAt()!.toISOString()}`,
        `- Duration: ${Math.round(instance.getDuration() / 1000)}s`,
      );
    }

    const labels = instance.getLabels();
    if (Object.keys(labels).length > 0) {
      lines.push(
        `- Labels: ${Object.entries(labels)
          .map(([k, v]) => `${k}=${v}`)
          .join(", ")}`,
      );
    }

    const impacted = instance.getImpactedResources();
    if (impacted.length > 0) {
      lines.push(`- Impacted resources: ${impacted.join(", ")}`);
    }

    if (instance.getQuery()) {
      lines.push(
        `- Triggering query (${instance.getQueryLanguage() ?? "unknown"}): ${instance.getQuery()}`,
      );
    }

    // Evidence chain: reference the captured snapshot chart so the analysis
    // (and its readers) can tie every claim back to the recorded evidence.
    const snapshotUrl = instance.getSnapshotUrl();
    if (snapshotUrl) {
      lines.push(`- Evidence snapshot chart: ${snapshotUrl}`);
    }

    const history = instance.getValueHistory();
    if (history.length > 0) {
      const values = history
        .map((s) => `${s.ts}: ${s.value}`)
        .slice(-20)
        .join("; ");
      lines.push(`- Value history (most recent): ${values}`);
    }

    // Related lifecycle events on the instance itself.
    const events: string[] = [];
    if (instance.getAcknowledgedAt()) {
      events.push(
        `acknowledged at ${instance.getAcknowledgedAt()!.toISOString()} by ${instance.getAcknowledgedBy() ?? "unknown"}`,
      );
    }
    if (instance.getResolvedAt()) {
      events.push(
        `resolved at ${instance.getResolvedAt()!.toISOString()} by ${instance.getResolvedBy() ?? "system"}` +
          (instance.getResolution()
            ? ` (${instance.getResolution()})`
            : ""),
      );
    }
    if (events.length > 0) {
      lines.push(`- Related events: ${events.join("; ")}`);
    }

    return lines.join("\n");
  }

  /**
   * Deliver the RCA-completed email (TFO theme, informative excerpt +
   * evidence rows) to the org's default EMAIL channels. Never throws —
   * notification failures must not break RCA generation.
   */
  private async notifyRcaCompleted(
    rca: RcaAnalysis,
    instance: AlertInstance,
  ): Promise<void> {
    try {
      const defaults = await this.notificationChannelService.getDefaults(
        instance.getOrganizationId(),
      );
      const emailChannels = (defaults ?? []).filter((c) => c.type === "email");
      if (emailChannels.length === 0) {
        this.logger.debug(
          `No default email channels — skipping RCA-completed email for org ${instance.getOrganizationId()}`,
        );
        return;
      }

      const evidence: { label: string; value: string }[] = [];
      const snapshotUrl = instance.getSnapshotUrl();
      if (snapshotUrl) evidence.push({ label: "Snapshot", value: snapshotUrl });
      evidence.push({
        label: "Fired at",
        value: instance.getStartsAt().toISOString(),
      });
      if (instance.getAcknowledgedAt()) {
        evidence.push({
          label: "Acknowledged",
          value: `${instance.getAcknowledgedAt()!.toISOString()} (by ${instance.getAcknowledgedBy() ?? "unknown"})`,
        });
      }
      if (instance.getResolvedAt()) {
        evidence.push({
          label: "Resolved",
          value: instance.getResolvedAt()!.toISOString(),
        });
      }

      const { html, subject } = this.emailService.renderRcaCompletedHtml({
        incidentId: instance.getId(),
        incidentTitle: instance.getTitle(),
        severity: String(instance.getSeverity()),
        analysisType: rca.getAnalysisType(),
        model: rca.getModel(),
        content: rca.getContent() ?? "",
        firedAt: instance.getStartsAt(),
        evidence,
      });

      for (const ch of emailChannels) {
        const cfg = ch.config as { recipients?: string[]; to?: string };
        const recipients = cfg?.recipients ?? (cfg?.to ? [cfg.to] : []);
        for (const to of recipients) {
          try {
            await this.emailService.sendRawHtmlEmail(to, subject, html);
          } catch (err) {
            this.logger.warn(
              `RCA-completed email to ${to} failed: ${err instanceof Error ? err.message : "unknown"}`,
            );
          }
        }
      }
      this.logger.log(
        `RCA-completed email dispatched for incident ${instance.getId()}`,
      );
    } catch (error) {
      this.logger.warn(
        `RCA-completed notification failed for incident ${instance.getId()}: ${error instanceof Error ? error.message : "unknown"}`,
      );
    }
  }

  /**
   * Machine-recorded evidence appendix persisted WITH the analysis content:
   * snapshot chart URL + fire/ack/resolve timestamps. Absolute times only.
   */
  private buildEvidenceBlock(instance: AlertInstance): string {
    const lines: string[] = [
      "---",
      "## Evidence (recorded at analysis time)",
    ];
    const snapshotUrl = instance.getSnapshotUrl();
    if (snapshotUrl) lines.push(`- Snapshot chart: ${snapshotUrl}`);
    lines.push(`- Alert fired at: ${instance.getStartsAt().toISOString()}`);
    if (instance.getAcknowledgedAt()) {
      lines.push(
        `- Acknowledged at: ${instance.getAcknowledgedAt()!.toISOString()} (by ${instance.getAcknowledgedBy() ?? "unknown"})`,
      );
    }
    if (instance.getResolvedAt()) {
      lines.push(`- Resolved at: ${instance.getResolvedAt()!.toISOString()}`);
    }
    const history = instance.getValueHistory();
    if (history.length > 0) {
      const values = history
        .slice(-10)
        .map((s) => `${s.ts}: ${s.value}`)
        .join("; ");
      lines.push(`- Value history (last ${Math.min(10, history.length)} samples): ${values}`);
    }
    return lines.join("\n");
  }
}
