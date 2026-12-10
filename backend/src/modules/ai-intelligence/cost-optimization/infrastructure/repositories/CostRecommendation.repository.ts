import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, IsNull } from "typeorm";
import { CostRecommendationEntity } from "../entities/CostRecommendation.entity";
import type { ICostRecommendationRepository } from "../../domain/repositories/ICostRecommendationRepository";
import { CostRecommendation } from "../../domain/entities/CostRecommendation";

@Injectable()
export class CostRecommendationRepository implements ICostRecommendationRepository {
  constructor(
    @InjectRepository(CostRecommendationEntity)
    private readonly repo: Repository<CostRecommendationEntity>,
  ) {}

  private toEntity(e: CostRecommendationEntity): CostRecommendation {
    return new CostRecommendation({
      id: e.id,
      organizationId: e.organizationId,
      workspaceId: e.workspaceId,
      category: e.category,
      title: e.title,
      description: e.description,
      estimatedMonthlySavings:
        e.estimatedMonthlySavings != null
          ? Number(e.estimatedMonthlySavings)
          : undefined,
      confidenceScore:
        e.confidenceScore != null ? Number(e.confidenceScore) : undefined,
      provider: e.provider,
      affectedResources: e.affectedResources ?? [],
      status: e.status as any,
      llmAnalysisId: e.llmAnalysisId,
      createdAt: e.createdAt,
      updatedAt: e.updatedAt,
      deletedAt: e.deletedAt,
    });
  }

  private toPartial(r: CostRecommendation): Partial<CostRecommendationEntity> {
    return {
      organizationId: r.organizationId,
      workspaceId: r.workspaceId,
      category: r.category,
      title: r.title,
      description: r.description,
      estimatedMonthlySavings: r.estimatedMonthlySavings,
      confidenceScore: r.confidenceScore,
      provider: r.provider,
      affectedResources: r.affectedResources,
      status: r.status,
      llmAnalysisId: r.llmAnalysisId,
    };
  }

  async findById(
    id: string,
    organizationId: string,
  ): Promise<CostRecommendation | null> {
    const e = await this.repo.findOne({
      where: { id, organizationId, deletedAt: IsNull() },
    });
    return e ? this.toEntity(e) : null;
  }

  async findAll(
    organizationId: string,
    page = 1,
    pageSize = 20,
    category?: string,
    provider?: string,
    status?: string,
  ): Promise<{ items: CostRecommendation[]; total: number }> {
    const where: any = { organizationId, deletedAt: IsNull() };
    if (category) where.category = category;
    if (provider) where.provider = provider;
    if (status) where.status = status;

    const [entities, total] = await this.repo.findAndCount({
      where,
      skip: (page - 1) * pageSize,
      take: pageSize,
      order: { estimatedMonthlySavings: "DESC" },
    });
    return { items: entities.map((e) => this.toEntity(e)), total };
  }

  async save(recommendation: CostRecommendation): Promise<CostRecommendation> {
    const saved = await this.repo.save({
      ...this.toPartial(recommendation),
      id: recommendation.id || undefined,
    } as any);
    return this.toEntity(saved);
  }

  async update(
    recommendation: CostRecommendation,
  ): Promise<CostRecommendation> {
    await this.repo.update(recommendation.id, this.toPartial(recommendation));
    const updated = await this.repo.findOneOrFail({
      where: { id: recommendation.id },
    });
    return this.toEntity(updated);
  }

  async delete(id: string, organizationId: string): Promise<void> {
    await this.repo.softDelete({ id, organizationId });
  }
}
