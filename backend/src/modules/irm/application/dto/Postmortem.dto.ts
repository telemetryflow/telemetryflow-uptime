import {
  Postmortem,
  PostmortemActionItem,
  PostmortemTimelineEntry,
} from "../../domain";

export class PostmortemResponseDto {
  id: string;
  incidentId: string;
  organizationId: string;
  title: string;
  status: string;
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

  static fromDomain(postmortem: Postmortem): PostmortemResponseDto {
    const dto = new PostmortemResponseDto();
    dto.id = postmortem.getId();
    dto.incidentId = postmortem.getIncidentId();
    dto.organizationId = postmortem.getOrganizationId();
    dto.title = postmortem.getTitle();
    dto.status = postmortem.getStatus();
    dto.summary = postmortem.getSummary();
    dto.impact = postmortem.getImpact();
    dto.detection = postmortem.getDetection();
    dto.response = postmortem.getResponse();
    dto.timeline = postmortem.getTimeline();
    dto.rootCause = postmortem.getRootCause();
    dto.lessonsLearned = postmortem.getLessonsLearned();
    dto.actionItems = postmortem.getActionItems();
    dto.rcaAnalysisId = postmortem.getRcaAnalysisId();
    dto.createdById = postmortem.getCreatedById();
    dto.reviewedById = postmortem.getReviewedById();
    dto.publishedAt = postmortem.getPublishedAt();
    dto.createdAt = postmortem.getCreatedAt();
    dto.updatedAt = postmortem.getUpdatedAt();
    return dto;
  }
}
