import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, In } from "typeorm";
import {
  Incident,
  IncidentSeverity,
  IncidentStatus,
} from "../../domain/aggregates/Incident";
import {
  IIncidentRepository,
  FindIncidentsOptions,
} from "../../domain/repositories/IIncidentRepository";
import { IncidentEntity } from "../entities/Incident.entity";

@Injectable()
export class IncidentRepository implements IIncidentRepository {
  constructor(
    @InjectRepository(IncidentEntity)
    private readonly repo: Repository<IncidentEntity>,
  ) {}

  private toDomain(e: IncidentEntity): Incident {
    return Incident.reconstitute({
      id: e.id,
      organizationId: e.organizationId,
      correlationKey: e.correlationKey,
      title: e.title,
      severity: e.severity as IncidentSeverity,
      status: e.status as IncidentStatus,
      alertInstanceIds: e.alertInstanceIds ?? [],
      firstSeenAt: e.firstSeenAt,
      lastSeenAt: e.lastSeenAt,
      acknowledgedAt: e.acknowledgedAt,
      resolvedAt: e.resolvedAt,
      createdAt: e.createdAt,
      updatedAt: e.updatedAt,
    });
  }

  async findById(id: string): Promise<Incident | null> {
    const e = await this.repo.findOne({ where: { id } });
    return e ? this.toDomain(e) : null;
  }

  async findOpenByCorrelationKey(
    organizationId: string,
    correlationKey: string,
  ): Promise<Incident | null> {
    const e = await this.repo.findOne({
      where: [
        { organizationId, correlationKey, status: IncidentStatus.OPEN },
        { organizationId, correlationKey, status: IncidentStatus.ACKNOWLEDGED },
      ],
    });
    return e ? this.toDomain(e) : null;
  }

  async findByOrganization(
    organizationId: string,
    options: FindIncidentsOptions = {},
  ): Promise<{ items: Incident[]; total: number }> {
    const page = options.page ?? 1;
    const pageSize = options.pageSize ?? 50;
    const where: Record<string, unknown> = { organizationId };
    if (options.status) {
      where.status = Array.isArray(options.status)
        ? In(options.status)
        : options.status;
    }
    if (options.severity) where.severity = options.severity;

    const [entities, total] = await this.repo.findAndCount({
      where,
      order: { lastSeenAt: "DESC" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return { items: entities.map((e) => this.toDomain(e)), total };
  }

  async countByStatus(
    organizationId: string,
  ): Promise<Record<IncidentStatus, number>> {
    const rows = await this.repo
      .createQueryBuilder("i")
      .select("i.status", "status")
      .addSelect("COUNT(*)", "count")
      .where("i.organization_id = :organizationId", { organizationId })
      .andWhere("i.deleted_at IS NULL")
      .groupBy("i.status")
      .getRawMany<{ status: string; count: string }>();

    const result: Record<IncidentStatus, number> = {
      [IncidentStatus.OPEN]: 0,
      [IncidentStatus.ACKNOWLEDGED]: 0,
      [IncidentStatus.RESOLVED]: 0,
    };
    for (const row of rows) {
      if (row.status in result) {
        result[row.status as IncidentStatus] = Number(row.count);
      }
    }
    return result;
  }

  async save(incident: Incident): Promise<void> {
    const p = incident.toJSON();
    await this.repo.save({
      id: p.id,
      organizationId: p.organizationId,
      correlationKey: p.correlationKey,
      title: p.title,
      severity: p.severity,
      status: p.status,
      alertInstanceIds: p.alertInstanceIds,
      firstSeenAt: p.firstSeenAt,
      lastSeenAt: p.lastSeenAt,
      acknowledgedAt: p.acknowledgedAt,
      resolvedAt: p.resolvedAt,
    });
  }
}
