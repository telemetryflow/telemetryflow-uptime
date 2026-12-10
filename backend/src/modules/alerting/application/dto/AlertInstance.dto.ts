import {
  AlertInstance,
  AlertInstanceStatus,
  AlertSnapshotStatus,
  AlertSeverity,
  AlertPolicyProps,
  AlertTagProps,
  AlertInstanceValueSample,
} from "../../domain";

export class AlertInstanceResponseDto {
  id: string;
  alertRuleId: string;
  organizationId: string;
  workspaceId?: string;
  status: AlertInstanceStatus;
  severity: AlertSeverity;
  priority: string;
  title: string;
  description: string;
  caption?: string;
  currentValue: number;
  threshold: number;
  /** Rolling per-evaluation value history — the SAME series the SVG snapshot
   *  polyline is drawn from — powering the Metric Trend chart (ALR10009). */
  valueHistory: AlertInstanceValueSample[];
  labels: Record<string, string>;
  annotations: Record<string, string>;
  impactedResources: string[];
  tags: AlertTagProps[];
  policy?: AlertPolicyProps;
  query?: string;
  queryLanguage?: string;
  snapshotUrl?: string;
  snapshotStatus?: AlertSnapshotStatus;
  snapshotGeneratedAt?: Date;
  startsAt: Date;
  endsAt?: Date;
  duration: number;
  acknowledgedAt?: Date;
  acknowledgedBy?: string;
  acknowledgeComment?: string;
  resolvedAt?: Date;
  resolvedBy?: string;
  resolution?: string;
  fingerprint: string;
  silencedUntil?: Date;
  createdAt: Date;
  updatedAt: Date;

  static fromDomain(instance: AlertInstance): AlertInstanceResponseDto {
    const dto = new AlertInstanceResponseDto();
    dto.id = instance.getId();
    dto.alertRuleId = instance.getAlertRuleId();
    dto.organizationId = instance.getOrganizationId();
    dto.workspaceId = instance.getWorkspaceId();
    dto.status = instance.getStatus();
    dto.severity = instance.getSeverity();
    dto.priority = instance.getPriority().toString();
    dto.title = instance.getTitle();
    dto.description = instance.getDescription();
    dto.caption = instance.getCaption();
    dto.currentValue = instance.getCurrentValue();
    dto.threshold = instance.getThreshold();
    dto.valueHistory = instance.getValueHistory();
    dto.labels = instance.getLabels();
    dto.annotations = instance.getAnnotations();
    dto.impactedResources = instance.getImpactedResources();
    dto.tags = instance.getTags().map((t) => t.toJSON());
    dto.policy = instance.getPolicy()?.toJSON();
    dto.query = instance.getQuery();
    dto.queryLanguage = instance.getQueryLanguage();
    dto.snapshotUrl = instance.getSnapshotUrl();
    dto.snapshotStatus = instance.getSnapshotStatus();
    dto.snapshotGeneratedAt = instance.getSnapshotGeneratedAt();
    dto.startsAt = instance.getStartsAt();
    dto.endsAt = instance.getEndsAt();
    dto.duration = instance.getDuration();
    dto.acknowledgedAt = instance.getAcknowledgedAt();
    dto.acknowledgedBy = instance.getAcknowledgedBy();
    dto.acknowledgeComment = instance.getAcknowledgeComment();
    dto.resolvedAt = instance.getResolvedAt();
    dto.resolvedBy = instance.getResolvedBy();
    dto.resolution = instance.getResolution();
    dto.fingerprint = instance.getFingerprint();
    dto.silencedUntil = instance.getSilencedUntil();
    dto.createdAt = instance.getCreatedAt();
    dto.updatedAt = instance.getUpdatedAt();
    return dto;
  }
}

export class AlertStatsResponseDto {
  total: number;
  firing: number;
  acknowledged: number;
  resolved: number;
  silenced: number;
  bySeverity: {
    critical: number;
    warning: number;
    info: number;
  };
}
