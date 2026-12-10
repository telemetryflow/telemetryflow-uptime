import { v4 as uuidv4 } from "uuid";
import { RcaAnalysis } from "./RcaAnalysis";
import { DomainError } from "@/shared/errors";

export enum PostmortemStatus {
  DRAFT = "draft",
  IN_REVIEW = "in_review",
  PUBLISHED = "published",
}

/** A single timeline entry: `ts` is an ISO-8601 timestamp string. */
export interface PostmortemTimelineEntry {
  ts: string;
  event: string;
}

export interface PostmortemActionItem {
  item: string;
  owner?: string;
  dueDate?: string;
  done?: boolean;
}

export interface PostmortemProps {
  id: string;
  incidentId: string;
  organizationId: string;
  title: string;
  status: PostmortemStatus;
  /**
   * Alert fingerprint (rule + labels) of the source incident. Stable across
   * repeated firings of the same alert, so Sync RCA can fall back to matching
   * a completed RCA by fingerprint when the per-firing incidentId differs.
   */
  fingerprint?: string;
  summary?: string;
  impact?: string;
  detection?: string;
  response?: string;
  timeline: PostmortemTimelineEntry[];
  rootCause?: string;
  lessonsLearned?: string;
  actionItems: PostmortemActionItem[];
  rcaAnalysisId?: string;
  createdById: string;
  reviewedById?: string;
  publishedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Post-incident postmortem document for a single alert incident.
 *
 * Lifecycle: draft → in_review → published (published documents are locked
 * from content edits). The rootCause field is synced from the linked
 * RcaAnalysis via syncFromRca().
 */
export class Postmortem {
  private constructor(private props: PostmortemProps) {}

  static create(params: {
    incidentId: string;
    organizationId: string;
    title: string;
    createdById: string;
    fingerprint?: string;
    summary?: string;
    impact?: string;
    detection?: string;
    response?: string;
    timeline?: PostmortemTimelineEntry[];
    rootCause?: string;
    lessonsLearned?: string;
    actionItems?: PostmortemActionItem[];
    rcaAnalysisId?: string;
  }): Postmortem {
    if (!params.incidentId) {
      throw new DomainError("incidentId is required for Postmortem", "INCIDENTID_IS_REQUIRED_FOR_POSTMORTEM");
    }
    if (!params.organizationId) {
      throw new DomainError("organizationId is required for Postmortem", "ORGANIZATIONID_IS_REQUIRED_FOR_POSTMORTEM");
    }
    if (!params.title || !params.title.trim()) {
      throw new DomainError("title is required for Postmortem", "TITLE_IS_REQUIRED_FOR_POSTMORTEM");
    }
    const now = new Date();
    return new Postmortem({
      id: uuidv4(),
      incidentId: params.incidentId,
      organizationId: params.organizationId,
      title: params.title.trim(),
      status: PostmortemStatus.DRAFT,
      fingerprint: params.fingerprint,
      summary: params.summary,
      impact: params.impact,
      detection: params.detection,
      response: params.response,
      timeline: params.timeline ?? [],
      rootCause: params.rootCause,
      lessonsLearned: params.lessonsLearned,
      actionItems: params.actionItems ?? [],
      rcaAnalysisId: params.rcaAnalysisId,
      createdById: params.createdById,
      createdAt: now,
      updatedAt: now,
    });
  }

  static reconstitute(props: PostmortemProps): Postmortem {
    return new Postmortem({
      ...props,
      status: props.status ?? PostmortemStatus.DRAFT,
      timeline: props.timeline ?? [],
      actionItems: props.actionItems ?? [],
    });
  }

  // Getters
  getId(): string {
    return this.props.id;
  }

  getIncidentId(): string {
    return this.props.incidentId;
  }

  getOrganizationId(): string {
    return this.props.organizationId;
  }

  getTitle(): string {
    return this.props.title;
  }

  getStatus(): PostmortemStatus {
    return this.props.status;
  }

  getFingerprint(): string | undefined {
    return this.props.fingerprint;
  }

  getSummary(): string | undefined {
    return this.props.summary;
  }

  getImpact(): string | undefined {
    return this.props.impact;
  }

  getDetection(): string | undefined {
    return this.props.detection;
  }

  getResponse(): string | undefined {
    return this.props.response;
  }

  getTimeline(): PostmortemTimelineEntry[] {
    return [...this.props.timeline];
  }

  getRootCause(): string | undefined {
    return this.props.rootCause;
  }

  getLessonsLearned(): string | undefined {
    return this.props.lessonsLearned;
  }

  getActionItems(): PostmortemActionItem[] {
    return this.props.actionItems.map((a) => ({ ...a }));
  }

  getRcaAnalysisId(): string | undefined {
    return this.props.rcaAnalysisId;
  }

  getCreatedById(): string {
    return this.props.createdById;
  }

  getReviewedById(): string | undefined {
    return this.props.reviewedById;
  }

  getPublishedAt(): Date | undefined {
    return this.props.publishedAt;
  }

  getCreatedAt(): Date {
    return this.props.createdAt;
  }

  getUpdatedAt(): Date {
    return this.props.updatedAt;
  }

  isPublished(): boolean {
    return this.props.status === PostmortemStatus.PUBLISHED;
  }

  // Commands

  /**
   * Update editable content fields. Published postmortems are immutable —
   * throws to force callers to respect the review lifecycle.
   */
  update(fields: {
    title?: string;
    summary?: string;
    impact?: string;
    detection?: string;
    response?: string;
    timeline?: PostmortemTimelineEntry[];
    lessonsLearned?: string;
    actionItems?: PostmortemActionItem[];
  }): void {
    if (this.isPublished()) {
      throw new DomainError("Cannot update a published postmortem", "CANNOT_UPDATE_A_PUBLISHED_POSTMORTEM");
    }
    if (fields.title !== undefined) {
      if (!fields.title.trim()) {
        throw new DomainError("title cannot be empty", "TITLE_CANNOT_BE_EMPTY");
      }
      this.props.title = fields.title.trim();
    }
    if (fields.summary !== undefined) this.props.summary = fields.summary;
    if (fields.impact !== undefined) this.props.impact = fields.impact;
    if (fields.detection !== undefined) this.props.detection = fields.detection;
    if (fields.response !== undefined) this.props.response = fields.response;
    if (fields.timeline !== undefined) this.props.timeline = [...fields.timeline];
    if (fields.lessonsLearned !== undefined) {
      this.props.lessonsLearned = fields.lessonsLearned;
    }
    if (fields.actionItems !== undefined) {
      this.props.actionItems = fields.actionItems.map((a) => ({ ...a }));
    }
    this.props.updatedAt = new Date();
  }

  /** Move a draft postmortem into review. */
  submitForReview(): void {
    if (this.props.status !== PostmortemStatus.DRAFT) {
      return;
    }
    this.props.status = PostmortemStatus.IN_REVIEW;
    this.props.updatedAt = new Date();
  }

  /** Publish the postmortem (from draft or in_review). */
  publish(reviewedById?: string): void {
    if (this.isPublished()) {
      return;
    }
    this.props.status = PostmortemStatus.PUBLISHED;
    this.props.reviewedById = reviewedById;
    this.props.publishedAt = new Date();
    this.props.updatedAt = new Date();
  }

  /**
   * Revert a published postmortem back to in_review so it can be edited, then
   * republished. Published documents stay immutable (update() still throws)
   * until explicitly unpublished — this is the audit-preserving edit path.
   */
  unpublish(): void {
    if (!this.isPublished()) {
      return;
    }
    this.props.status = PostmortemStatus.IN_REVIEW;
    this.props.publishedAt = undefined;
    this.props.updatedAt = new Date();
  }

  /** Pull the root-cause content + link from a completed RCA analysis. */
  syncFromRca(rca: RcaAnalysis): void {
    if (!rca || !rca.isCompleted()) {
      throw new DomainError("Only a completed RCA analysis can be synced", "ONLY_A_COMPLETED_RCA_ANALYSIS_CAN_BE_SYNCED");
    }
    this.props.rootCause = rca.getContent();
    this.props.rcaAnalysisId = rca.getId();
    this.props.updatedAt = new Date();
  }

  /** Flip the `done` flag of the action item at the given index. */
  toggleActionItem(index: number): void {
    if (index < 0 || index >= this.props.actionItems.length) {
      throw new DomainError(`Action item index ${index} is out of range`, "ACTION_ITEM_INDEX_IS_OUT_OF_RANGE");
    }
    const item = this.props.actionItems[index];
    this.props.actionItems[index] = { ...item, done: !item.done };
    this.props.updatedAt = new Date();
  }
}
