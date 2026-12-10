import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { RcaAnalysisEntity } from "../entities/RcaAnalysis.entity";
import {
  RcaAnalysis,
  RcaAnalysisStatus,
  RcaAnalysisType,
} from "../../domain";
import {
  IRcaAnalysisRepository,
  FindRcaAnalysesOptions,
} from "../../domain/repositories/IRcaAnalysisRepository";

@Injectable()
export class RcaAnalysisRepository implements IRcaAnalysisRepository {
  constructor(
    @InjectRepository(RcaAnalysisEntity)
    private readonly repository: Repository<RcaAnalysisEntity>,
  ) {}

  async findById(id: string): Promise<RcaAnalysis | null> {
    const entity = await this.repository.findOne({ where: { id } });
    return entity ? this.toDomain(entity) : null;
  }

  async findByIncidentId(incidentId: string): Promise<RcaAnalysis | null> {
    const entity = await this.repository.findOne({
      where: { incidentId },
      order: { createdAt: "DESC", id: "DESC" },
    });
    return entity ? this.toDomain(entity) : null;
  }

  /** Dedupe lookup: the RCA already produced for this alert fingerprint (if any). */
  async findByFingerprint(
    organizationId: string,
    fingerprint: string,
  ): Promise<RcaAnalysis | null> {
    if (!fingerprint) return null;
    const entity = await this.repository.findOne({
      where: { organizationId, fingerprint },
      order: { createdAt: "DESC", id: "DESC" },
    });
    return entity ? this.toDomain(entity) : null;
  }

  async findCompletedByOrganization(
    organizationId: string,
    options: FindRcaAnalysesOptions = {},
  ): Promise<{ items: RcaAnalysis[]; total: number }> {
    const { page = 1, pageSize = 20 } = options;

    const [entities, total] = await this.repository
      .createQueryBuilder("rca")
      .where("rca.organization_id = :organizationId", { organizationId })
      .andWhere("rca.status = :status", { status: RcaAnalysisStatus.COMPLETED })
      .orderBy("rca.generated_at", "DESC")
      .addOrderBy("rca.created_at", "DESC")
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();

    return {
      items: entities.map((entity) => this.toDomain(entity)),
      total,
    };
  }

  async save(rcaAnalysis: RcaAnalysis): Promise<void> {
    const entity = this.toEntity(rcaAnalysis);
    await this.repository.save(entity);
  }

  private toDomain(entity: RcaAnalysisEntity): RcaAnalysis {
    return RcaAnalysis.reconstitute({
      id: entity.id,
      incidentId: entity.incidentId,
      fingerprint: entity.fingerprint ?? null,
      organizationId: entity.organizationId,
      status: entity.status as RcaAnalysisStatus,
      analysisType: entity.analysisType as RcaAnalysisType,
      content: entity.content ?? undefined,
      model: entity.model ?? undefined,
      promptTokens: entity.promptTokens ?? undefined,
      completionTokens: entity.completionTokens ?? undefined,
      error: entity.error ?? undefined,
      generatedAt: entity.generatedAt ?? undefined,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
    });
  }

  private toEntity(rca: RcaAnalysis): RcaAnalysisEntity {
    const entity = new RcaAnalysisEntity();
    entity.id = rca.getId();
    entity.incidentId = rca.getIncidentId();
    entity.fingerprint = rca.getFingerprint();
    entity.organizationId = rca.getOrganizationId();
    entity.status = rca.getStatus();
    entity.analysisType = rca.getAnalysisType();
    entity.content = rca.getContent() ?? null;
    entity.model = rca.getModel() ?? null;
    entity.promptTokens = rca.getPromptTokens() ?? null;
    entity.completionTokens = rca.getCompletionTokens() ?? null;
    entity.error = rca.getError() ?? null;
    entity.generatedAt = rca.getGeneratedAt() ?? null;
    entity.createdAt = rca.getCreatedAt();
    entity.updatedAt = rca.getUpdatedAt();
    return entity;
  }
}
