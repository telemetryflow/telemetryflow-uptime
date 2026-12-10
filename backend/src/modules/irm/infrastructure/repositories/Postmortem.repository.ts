import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { In, Repository } from "typeorm";
import { PostmortemEntity } from "../entities/Postmortem.entity";
import {
  Postmortem,
  PostmortemStatus,
} from "../../domain";
import {
  IPostmortemRepository,
  FindPostmortemsOptions,
} from "../../domain/repositories/IPostmortemRepository";

@Injectable()
export class PostmortemRepository implements IPostmortemRepository {
  constructor(
    @InjectRepository(PostmortemEntity)
    private readonly repository: Repository<PostmortemEntity>,
  ) {}

  async findById(id: string): Promise<Postmortem | null> {
    const entity = await this.repository.findOne({ where: { id } });
    return entity ? this.toDomain(entity) : null;
  }

  async findByIncidentId(incidentId: string): Promise<Postmortem | null> {
    const entity = await this.repository.findOne({
      where: { incidentId },
      order: { createdAt: "DESC" },
    });
    return entity ? this.toDomain(entity) : null;
  }

  async findByIncidentIds(incidentIds: string[]): Promise<Postmortem[]> {
    if (incidentIds.length === 0) return [];
    const entities = await this.repository.find({
      where: { incidentId: In(incidentIds) },
    });
    return entities.map((e) => this.toDomain(e));
  }

  async findByOrganization(
    organizationId: string,
    options: FindPostmortemsOptions = {},
  ): Promise<{ items: Postmortem[]; total: number }> {
    const { page = 1, pageSize = 20, status } = options;

    const queryBuilder = this.repository
      .createQueryBuilder("postmortem")
      .where("postmortem.organization_id = :organizationId", {
        organizationId,
      });

    if (status) {
      if (Array.isArray(status)) {
        queryBuilder.andWhere("postmortem.status IN (:...statuses)", {
          statuses: status,
        });
      } else {
        queryBuilder.andWhere("postmortem.status = :status", { status });
      }
    }

    const [entities, total] = await queryBuilder
      .orderBy("postmortem.created_at", "DESC")
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();

    return {
      items: entities.map((entity) => this.toDomain(entity)),
      total,
    };
  }

  async save(postmortem: Postmortem): Promise<void> {
    const entity = this.toEntity(postmortem);
    await this.repository.save(entity);
  }

  async delete(id: string): Promise<void> {
    await this.repository.softDelete(id);
  }

  private toDomain(entity: PostmortemEntity): Postmortem {
    return Postmortem.reconstitute({
      id: entity.id,
      incidentId: entity.incidentId,
      organizationId: entity.organizationId,
      title: entity.title,
      status: entity.status as PostmortemStatus,
      fingerprint: entity.fingerprint ?? undefined,
      summary: entity.summary ?? undefined,
      impact: entity.impact ?? undefined,
      detection: entity.detection ?? undefined,
      response: entity.response ?? undefined,
      timeline: entity.timeline ?? [],
      rootCause: entity.rootCause ?? undefined,
      lessonsLearned: entity.lessonsLearned ?? undefined,
      actionItems: entity.actionItems ?? [],
      rcaAnalysisId: entity.rcaAnalysisId ?? undefined,
      createdById: entity.createdById,
      reviewedById: entity.reviewedById ?? undefined,
      publishedAt: entity.publishedAt ?? undefined,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }

  private toEntity(postmortem: Postmortem): PostmortemEntity {
    const entity = new PostmortemEntity();
    entity.id = postmortem.getId();
    entity.incidentId = postmortem.getIncidentId();
    entity.organizationId = postmortem.getOrganizationId();
    entity.title = postmortem.getTitle();
    entity.status = postmortem.getStatus();
    entity.fingerprint = postmortem.getFingerprint() ?? null;
    entity.summary = postmortem.getSummary() ?? null;
    entity.impact = postmortem.getImpact() ?? null;
    entity.detection = postmortem.getDetection() ?? null;
    entity.response = postmortem.getResponse() ?? null;
    entity.timeline = postmortem.getTimeline();
    entity.rootCause = postmortem.getRootCause() ?? null;
    entity.lessonsLearned = postmortem.getLessonsLearned() ?? null;
    entity.actionItems = postmortem.getActionItems();
    entity.rcaAnalysisId = postmortem.getRcaAnalysisId() ?? null;
    entity.createdById = postmortem.getCreatedById();
    entity.reviewedById = postmortem.getReviewedById() ?? null;
    entity.publishedAt = postmortem.getPublishedAt() ?? null;
    entity.createdAt = postmortem.getCreatedAt();
    entity.updatedAt = postmortem.getUpdatedAt();
    return entity;
  }
}
