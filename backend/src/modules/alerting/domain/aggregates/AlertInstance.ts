import { v4 as uuidv4 } from "uuid";
import { alertFingerprint } from "@/shared/utils/fingerprint";
import {
  AlertSeverity,
  AlertPriority,
  AlertPriorityLevel,
  AlertPolicy,
  AlertPolicyProps,
  AlertTag,
  AlertTagProps,
} from "../value-objects";
import { AlertResolvedEvent, AlertAcknowledgedEvent } from "../events";
import { DomainError } from "@/shared/errors";

export enum AlertInstanceStatus {
  FIRING = "firing",
  ACKNOWLEDGED = "acknowledged",
  RESOLVED = "resolved",
  SILENCED = "silenced",
}

export enum AlertSnapshotStatus {
  PRESENT = "present",
  CLEANED = "cleaned",
  FAILED = "failed",
}

/**
 * A single retained evaluation sample used to build the snapshot trend line.
 * `ts` is an ISO-8601 timestamp string; `value` is the evaluated metric value.
 */
export interface AlertInstanceValueSample {
  ts: string;
  value: number;
}

/** Cap on retained value-history samples (~1h at 1 evaluation/min). */
const VALUE_HISTORY_MAX = 60;

export interface AlertInstanceProps {
  id: string;
  alertRuleId: string;
  organizationId: string;
  workspaceId?: string;
  status: AlertInstanceStatus;
  severity: AlertSeverity;
  priority: AlertPriority;
  title: string;
  description: string;
  caption?: string;
  currentValue: number;
  threshold: number;
  /** Rolling per-evaluation value history powering the snapshot trend chart. */
  valueHistory: AlertInstanceValueSample[];
  labels: Record<string, string>;
  annotations: Record<string, string>;
  startsAt: Date;
  endsAt?: Date;
  acknowledgedAt?: Date;
  acknowledgedBy?: string;
  acknowledgeComment?: string;
  resolvedAt?: Date;
  resolvedBy?: string;
  resolution?: string;
  notificationsSent: string[];
  fingerprint: string;
  silencedUntil?: Date;
  createdAt: Date;
  updatedAt: Date;
  // Comprehensive metadata snapshot at fire time (normalized to VOs internally)
  policy?: AlertPolicy;
  impactedResources: string[];
  tags: AlertTag[];
  query?: string;
  queryLanguage?: string;
  // Snapshot image artifact
  snapshotUrl?: string;
  snapshotStatus?: AlertSnapshotStatus;
  snapshotGeneratedAt?: Date;
  /**
   * Raw renderer input (the exact data used to render the snapshot SVG) stored
   * as JSON so the image can be reproduced identically after the SVG file is
   * cleaned up by the retention sweeper. Survives cleanup; only the file is
   * deleted, never this metadata.
   */
  snapshotMetadata?: Record<string, unknown>;
}

/**
 * Input shape accepted by reconstitute(): like AlertInstanceProps but the
 * comprehensive-metadata fields may arrive as plain persistence props, which
 * are normalized into domain value objects internally.
 */
export type AlertInstanceReconstituteProps = Omit<
  AlertInstanceProps,
  "priority" | "policy" | "tags" | "impactedResources" | "valueHistory"
> & {
  priority?: AlertPriority | AlertPriorityLevel | string;
  policy?: AlertPolicy | AlertPolicyProps | null;
  tags?: AlertTag[] | AlertTagProps[];
  impactedResources?: string[];
  // Older rows predate the value_history column → tolerate undefined.
  valueHistory?: AlertInstanceValueSample[];
};

export interface AlertInstanceComprehensiveMetadata {
  severity: AlertSeverity;
  priority: string;
  caption?: string;
  policy?: AlertPolicyProps;
  impactedResources: string[];
  tags: AlertTagProps[];
  query?: string;
  queryLanguage?: string;
}

export class AlertInstance {
  private _domainEvents: unknown[] = [];

  private constructor(private props: AlertInstanceProps) {}

  static create(params: {
    alertRuleId: string;
    organizationId: string;
    severity: AlertSeverity;
    title: string;
    description: string;
    currentValue: number;
    threshold: number;
    labels?: Record<string, string>;
    annotations?: Record<string, string>;
    workspaceId?: string;
    priority?: AlertPriorityLevel | string;
    caption?: string;
    policy?: AlertPolicyProps;
    impactedResources?: string[];
    tags?: AlertTagProps[];
    query?: string;
    queryLanguage?: string;
    snapshotUrl?: string;
  }): AlertInstance {
    const now = new Date();
    const labels = params.labels || {};
    const severity = params.severity;
    const priority = params.priority
      ? AlertPriority.create(params.priority)
      : AlertPriority.fromSeverity(severity);
    const tags = (params.tags || []).map((t) => AlertTag.create(t));
    const policy = params.policy ? AlertPolicy.create(params.policy) : undefined;
    const caption = params.caption?.trim() || undefined;
    const impactedResources = (params.impactedResources || [])
      .map((r) => r?.trim())
      .filter((r): r is string => Boolean(r));

    // Generate fingerprint from labels and rule ID
    const fingerprint = AlertInstance.generateFingerprint(
      params.alertRuleId,
      labels,
    );

    return new AlertInstance({
      id: uuidv4(),
      alertRuleId: params.alertRuleId,
      organizationId: params.organizationId,
      workspaceId: params.workspaceId,
      status: AlertInstanceStatus.FIRING,
      severity,
      priority,
      title: params.title,
      description: params.description,
      caption,
      currentValue: params.currentValue,
      threshold: params.threshold,
      valueHistory: [{ ts: now.toISOString(), value: params.currentValue }],
      labels,
      annotations: params.annotations || {},
      startsAt: now,
      notificationsSent: [],
      fingerprint,
      createdAt: now,
      updatedAt: now,
      policy,
      impactedResources,
      tags,
      query: params.query?.trim() || undefined,
      queryLanguage: params.queryLanguage?.trim() || undefined,
      snapshotUrl: params.snapshotUrl,
    });
  }

  static reconstitute(
    props: AlertInstanceReconstituteProps,
  ): AlertInstance {
    // Normalize the comprehensive-metadata fields from plain persistence props
    // into domain value objects, and tolerate older rows missing the new fields.
    return new AlertInstance({
      ...props,
      priority: normalizePriority(props.priority, props.severity),
      policy: normalizePolicy(props.policy),
      tags: normalizeTags(props.tags),
      impactedResources: props.impactedResources
        ? [...props.impactedResources]
        : [],
      valueHistory: props.valueHistory ?? [],
    });
  }

  private static generateFingerprint(
    alertRuleId: string,
    labels: Record<string, string>,
  ): string {
    // The one shared alert-fingerprint generator — same `${ruleId}:${sorted
    // labels}` output this aggregate (and every pillar *Alert.handler) has
    // always produced, so existing alert fingerprints are unchanged.
    return alertFingerprint(alertRuleId, labels);
  }

  // Getters
  get domainEvents(): unknown[] {
    return [...this._domainEvents];
  }

  get id(): string {
    return this.props.id;
  }

  getId(): string {
    return this.props.id;
  }

  getAlertRuleId(): string {
    return this.props.alertRuleId;
  }

  getOrganizationId(): string {
    return this.props.organizationId;
  }

  getWorkspaceId(): string | undefined {
    return this.props.workspaceId;
  }

  getStatus(): AlertInstanceStatus {
    return this.props.status;
  }

  getSeverity(): AlertSeverity {
    return this.props.severity;
  }

  getPriority(): AlertPriority {
    return this.props.priority;
  }

  getCaption(): string | undefined {
    return this.props.caption;
  }

  getPolicy(): AlertPolicy | undefined {
    return this.props.policy;
  }

  getImpactedResources(): string[] {
    return [...(this.props.impactedResources || [])];
  }

  getTags(): AlertTag[] {
    return [...this.props.tags];
  }

  getQuery(): string | undefined {
    return this.props.query;
  }

  getQueryLanguage(): string | undefined {
    return this.props.queryLanguage;
  }

  getSnapshotUrl(): string | undefined {
    return this.props.snapshotUrl;
  }

  getSnapshotStatus(): AlertSnapshotStatus | undefined {
    return this.props.snapshotStatus;
  }

  getSnapshotGeneratedAt(): Date | undefined {
    return this.props.snapshotGeneratedAt;
  }

  /**
   * The raw renderer input stored at generation time. Used to reproduce the
   * snapshot image after the SVG file has been cleaned up.
   */
  getSnapshotMetadata(): Record<string, unknown> | undefined {
    if (!this.props.snapshotMetadata) return undefined;
    // Deep-clone so callers cannot mutate the aggregate's stored metadata.
    return JSON.parse(JSON.stringify(this.props.snapshotMetadata));
  }

  getComprehensiveMetadata(): AlertInstanceComprehensiveMetadata {
    return {
      severity: this.props.severity,
      priority: this.props.priority.toString(),
      caption: this.props.caption,
      policy: this.props.policy?.toJSON(),
      impactedResources: this.getImpactedResources(),
      tags: this.props.tags.map((t) => t.toJSON()),
      query: this.props.query,
      queryLanguage: this.props.queryLanguage,
    };
  }

  getTitle(): string {
    return this.props.title;
  }

  getDescription(): string {
    return this.props.description;
  }

  getCurrentValue(): number {
    return this.props.currentValue;
  }

  getThreshold(): number {
    return this.props.threshold;
  }

  getLabels(): Record<string, string> {
    return { ...this.props.labels };
  }

  getAnnotations(): Record<string, string> {
    return { ...this.props.annotations };
  }

  getStartsAt(): Date {
    return this.props.startsAt;
  }

  getEndsAt(): Date | undefined {
    return this.props.endsAt;
  }

  getAcknowledgedAt(): Date | undefined {
    return this.props.acknowledgedAt;
  }

  getAcknowledgedBy(): string | undefined {
    return this.props.acknowledgedBy;
  }

  getAcknowledgeComment(): string | undefined {
    return this.props.acknowledgeComment;
  }

  getResolvedAt(): Date | undefined {
    return this.props.resolvedAt;
  }

  getResolvedBy(): string | undefined {
    return this.props.resolvedBy;
  }

  getResolution(): string | undefined {
    return this.props.resolution;
  }

  getNotificationsSent(): string[] {
    return [...this.props.notificationsSent];
  }

  getFingerprint(): string {
    return this.props.fingerprint;
  }

  getSilencedUntil(): Date | undefined {
    return this.props.silencedUntil;
  }

  getCreatedAt(): Date {
    return this.props.createdAt;
  }

  getUpdatedAt(): Date {
    return this.props.updatedAt;
  }

  getDuration(): number {
    const endTime = this.props.endsAt || new Date();
    return endTime.getTime() - this.props.startsAt.getTime();
  }

  isFiring(): boolean {
    return this.props.status === AlertInstanceStatus.FIRING;
  }

  isResolved(): boolean {
    return this.props.status === AlertInstanceStatus.RESOLVED;
  }

  isSilenced(): boolean {
    if (this.props.status === AlertInstanceStatus.SILENCED) {
      return true;
    }
    if (this.props.silencedUntil && this.props.silencedUntil > new Date()) {
      return true;
    }
    return false;
  }

  getValue(): number {
    return this.props.currentValue;
  }

  getFiredAt(): Date {
    return this.props.startsAt;
  }

  // Commands
  escalate(escalationLevel: number): void {
    // Escalation logic - could be extended to update severity or other properties
    this.props.annotations = {
      ...this.props.annotations,
      escalation_level: escalationLevel.toString(),
      escalated_at: new Date().toISOString(),
    };
    this.props.updatedAt = new Date();
  }
  acknowledge(userId: string, comment?: string): void {
    if (this.props.status !== AlertInstanceStatus.FIRING) {
      return;
    }

    this.props.status = AlertInstanceStatus.ACKNOWLEDGED;
    this.props.acknowledgedAt = new Date();
    this.props.acknowledgedBy = userId;
    this.props.acknowledgeComment = comment;
    this.props.updatedAt = new Date();

    this._domainEvents.push(
      new AlertAcknowledgedEvent(
        this.props.alertRuleId,
        this.props.id,
        this.props.organizationId,
        userId,
        comment,
      ),
    );
  }

  resolve(
    resolvedBy: "auto" | "manual",
    userId?: string,
    resolution?: string,
  ): void {
    if (this.props.status === AlertInstanceStatus.RESOLVED) {
      return;
    }

    this.props.status = AlertInstanceStatus.RESOLVED;
    this.props.endsAt = new Date();
    this.props.resolvedAt = new Date();
    this.props.resolvedBy = resolvedBy === "manual" ? userId : "system";
    this.props.resolution = resolution;
    this.props.updatedAt = new Date();

    this._domainEvents.push(
      new AlertResolvedEvent(
        this.props.alertRuleId,
        this.props.id,
        this.props.organizationId,
        resolvedBy,
        userId,
        resolution,
      ),
    );
  }

  silence(until: Date): void {
    this.props.status = AlertInstanceStatus.SILENCED;
    this.props.silencedUntil = until;
    this.props.updatedAt = new Date();
  }

  unsilence(): void {
    if (this.props.status === AlertInstanceStatus.SILENCED) {
      this.props.status = AlertInstanceStatus.FIRING;
      this.props.silencedUntil = undefined;
      this.props.updatedAt = new Date();
    }
  }

  updateValue(value: number): void {
    this.props.currentValue = value;
    this.props.updatedAt = new Date();
    // Append the newly evaluated value to the rolling history (immutably),
    // capped to the most recent VALUE_HISTORY_MAX samples.
    const sample: AlertInstanceValueSample = {
      ts: new Date().toISOString(),
      value,
    };
    this.props.valueHistory = [...this.props.valueHistory, sample].slice(
      -VALUE_HISTORY_MAX,
    );
  }

  /** The retained per-evaluation value history (copy). */
  getValueHistory(): AlertInstanceValueSample[] {
    return [...this.props.valueHistory];
  }

  recordNotificationSent(channelId: string): void {
    if (!this.props.notificationsSent.includes(channelId)) {
      this.props.notificationsSent.push(channelId);
      this.props.updatedAt = new Date();
    }
  }

  /**
   * Record that a snapshot image artifact was generated and is available at url.
   * The raw renderer input (metadata) is stored alongside so the image can be
   * reproduced identically after the SVG file is cleaned up — only the file is
   * deleted by the retention sweeper, never this metadata.
   */
  recordSnapshot(
    url: string,
    generatedAt: Date = new Date(),
    metadata?: Record<string, unknown>,
  ): void {
    if (!url) {
      throw new DomainError("Snapshot URL is required", "SNAPSHOT_URL_IS_REQUIRED");
    }
    this.props.snapshotUrl = url;
    this.props.snapshotStatus = AlertSnapshotStatus.PRESENT;
    this.props.snapshotGeneratedAt = generatedAt;
    if (metadata !== undefined) {
      this.props.snapshotMetadata = metadata;
    }
    this.props.updatedAt = new Date();
  }

  /**
   * Mark the snapshot artifact as cleaned up by the retention sweeper. The URL
   * is retained so the snapshot can be regenerated on demand.
   */
  markSnapshotCleaned(): void {
    this.props.snapshotStatus = AlertSnapshotStatus.CLEANED;
    this.props.updatedAt = new Date();
  }

  /**
   * Mark the snapshot generation as failed.
   */
  markSnapshotFailed(): void {
    this.props.snapshotStatus = AlertSnapshotStatus.FAILED;
    this.props.updatedAt = new Date();
  }

  clearEvents(): void {
    this._domainEvents = [];
  }
}

// ---------------------------------------------------------------------------
// Normalization helpers — coerce persistence/plain props into domain VOs.
// ---------------------------------------------------------------------------

function normalizePriority(
  priority: AlertPriority | AlertPriorityLevel | string | undefined,
  severity: AlertSeverity,
): AlertPriority {
  if (!priority) {
    return AlertPriority.fromSeverity(severity);
  }
  if (priority instanceof AlertPriority) {
    return priority;
  }
  try {
    return AlertPriority.create(priority);
  } catch {
    return AlertPriority.fromSeverity(severity);
  }
}

function normalizePolicy(
  policy: AlertPolicy | AlertPolicyProps | null | undefined,
): AlertPolicy | undefined {
  if (!policy) return undefined;
  if (policy instanceof AlertPolicy) return policy;
  try {
    return AlertPolicy.create(policy);
  } catch {
    return undefined;
  }
}

function normalizeTags(
  tags: AlertTag[] | AlertTagProps[] | undefined,
): AlertTag[] {
  if (!tags || !Array.isArray(tags)) return [];
  const out: AlertTag[] = [];
  for (const t of tags) {
    if (t instanceof AlertTag) {
      out.push(t);
    } else {
      try {
        out.push(AlertTag.create(t));
      } catch {
        // Skip malformed tag entries from older rows.
      }
    }
  }
  return out;
}
