import { randomUUID } from "crypto";

export enum IncidentSeverity {
  CRITICAL = "critical",
  WARNING = "warning",
  INFO = "info",
}

export enum IncidentStatus {
  OPEN = "open",
  ACKNOWLEDGED = "acknowledged",
  RESOLVED = "resolved",
}

// Severity ranking so an incident always reflects its worst constituent alert.
const SEVERITY_RANK: Record<IncidentSeverity, number> = {
  [IncidentSeverity.CRITICAL]: 3,
  [IncidentSeverity.WARNING]: 2,
  [IncidentSeverity.INFO]: 1,
};

export interface IncidentProps {
  id: string;
  organizationId: string;
  /** Stable grouping key (e.g. alert rule id or service) used to dedupe alerts into one incident. */
  correlationKey: string;
  title: string;
  severity: IncidentSeverity;
  status: IncidentStatus;
  /** Alert instance ids folded into this incident. */
  alertInstanceIds: string[];
  firstSeenAt: Date;
  lastSeenAt: Date;
  acknowledgedAt: Date | null;
  resolvedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Incident aggregate — an IRM-owned grouping of correlated alerts. Alerts sharing
 * a correlation key (same rule/service) while firing collapse into ONE incident,
 * giving MTTA/MTTR, assignment and ITSM sync a single anchor. Hand-rolled to
 * match the neighbouring alerting aggregates (no base class).
 */
export class Incident {
  private constructor(private props: IncidentProps) {}

  static create(input: {
    organizationId: string;
    correlationKey: string;
    title: string;
    severity: IncidentSeverity;
    alertInstanceId: string;
    seenAt: Date;
  }): Incident {
    const now = new Date();
    return new Incident({
      id: randomUUID(),
      organizationId: input.organizationId,
      correlationKey: input.correlationKey,
      title: input.title,
      severity: input.severity,
      status: IncidentStatus.OPEN,
      alertInstanceIds: [input.alertInstanceId],
      firstSeenAt: input.seenAt,
      lastSeenAt: input.seenAt,
      acknowledgedAt: null,
      resolvedAt: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  static reconstitute(props: IncidentProps): Incident {
    return new Incident({ ...props });
  }

  /** Fold another firing alert into this incident (idempotent on instance id). */
  linkAlert(alertInstanceId: string, severity: IncidentSeverity, seenAt: Date): void {
    if (!this.props.alertInstanceIds.includes(alertInstanceId)) {
      this.props.alertInstanceIds = [...this.props.alertInstanceIds, alertInstanceId];
    }
    if (SEVERITY_RANK[severity] > SEVERITY_RANK[this.props.severity]) {
      this.props.severity = severity;
    }
    if (seenAt > this.props.lastSeenAt) this.props.lastSeenAt = seenAt;
    // A new firing alert reopens a resolved incident.
    if (this.props.status === IncidentStatus.RESOLVED) {
      this.props.status = IncidentStatus.OPEN;
      this.props.resolvedAt = null;
    }
    this.touch();
  }

  acknowledge(): void {
    if (this.props.status === IncidentStatus.OPEN) {
      this.props.status = IncidentStatus.ACKNOWLEDGED;
      this.props.acknowledgedAt = new Date();
      this.touch();
    }
  }

  resolve(at: Date = new Date()): void {
    if (this.props.status !== IncidentStatus.RESOLVED) {
      this.props.status = IncidentStatus.RESOLVED;
      this.props.resolvedAt = at;
      this.touch();
    }
  }

  private touch(): void {
    this.props.updatedAt = new Date();
  }

  get id(): string { return this.props.id; }
  get organizationId(): string { return this.props.organizationId; }
  get correlationKey(): string { return this.props.correlationKey; }
  get title(): string { return this.props.title; }
  get severity(): IncidentSeverity { return this.props.severity; }
  get status(): IncidentStatus { return this.props.status; }
  get alertInstanceIds(): string[] { return [...this.props.alertInstanceIds]; }
  get alertCount(): number { return this.props.alertInstanceIds.length; }
  get firstSeenAt(): Date { return this.props.firstSeenAt; }
  get lastSeenAt(): Date { return this.props.lastSeenAt; }
  get acknowledgedAt(): Date | null { return this.props.acknowledgedAt; }
  get resolvedAt(): Date | null { return this.props.resolvedAt; }
  get createdAt(): Date { return this.props.createdAt; }
  get updatedAt(): Date { return this.props.updatedAt; }

  toJSON(): IncidentProps {
    return { ...this.props, alertInstanceIds: [...this.props.alertInstanceIds] };
  }
}
