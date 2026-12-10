import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { LessThan, Repository } from "typeorm";
import { randomUUID } from "crypto";
import { FlareEntity } from "../entities/Flare.entity";
import {
  FlareArchive,
  FlareMetadata,
  FlareRecordInput,
  FindFlaresOptions,
  IFlareRepository,
} from "../../domain/repositories/IFlareRepository";
import { FLARE_STATUS_RECEIVED } from "../../domain/constants";

@Injectable()
export class FlareRepository implements IFlareRepository {
  constructor(
    @InjectRepository(FlareEntity)
    private readonly repo: Repository<FlareEntity>,
  ) {}

  private toMetadata(e: FlareEntity): FlareMetadata {
    return {
      id: e.id,
      organizationId: e.organizationId,
      incidentRef: e.incidentRef,
      incidentId: e.incidentId,
      filename: e.filename,
      sizeBytes: e.sizeBytes,
      sha256: e.sha256,
      hostname: e.hostname,
      agentKeyId: e.agentKeyId,
      storageBackend: e.storageBackend,
      status: e.status,
      createdAt: e.createdAt,
    };
  }

  async create(input: FlareRecordInput): Promise<FlareMetadata> {
    const entity = this.repo.create({
      id: randomUUID(),
      organizationId: input.organizationId,
      incidentId: input.incidentId,
      incidentRef: input.incidentRef,
      filename: input.filename,
      sizeBytes: input.sizeBytes,
      sha256: input.sha256,
      hostname: input.hostname,
      agentKeyId: input.agentKeyId,
      storageBackend: input.storageBackend,
      storageKey: null,
      archive: input.archive,
      status: FLARE_STATUS_RECEIVED,
    });
    const saved = await this.repo.save(entity);
    return this.toMetadata(saved);
  }

  async findByChecksum(
    organizationId: string,
    sha256: string,
  ): Promise<FlareMetadata | null> {
    const e = await this.repo.findOne({ where: { organizationId, sha256 } });
    return e ? this.toMetadata(e) : null;
  }

  async findById(
    organizationId: string,
    id: string,
  ): Promise<FlareMetadata | null> {
    const e = await this.repo.findOne({ where: { organizationId, id } });
    return e ? this.toMetadata(e) : null;
  }

  async findArchive(
    organizationId: string,
    id: string,
  ): Promise<FlareArchive | null> {
    // The archive column is `select: false`; opt it in explicitly here only.
    const e = await this.repo
      .createQueryBuilder("f")
      .addSelect("f.archive")
      .where("f.id = :id", { id })
      .andWhere("f.organization_id = :organizationId", { organizationId })
      .andWhere("f.deleted_at IS NULL")
      .getOne();
    if (!e || !e.archive) {
      return null;
    }
    return {
      filename: e.filename,
      sizeBytes: e.sizeBytes,
      sha256: e.sha256,
      archive: e.archive,
    };
  }

  async findByOrganization(
    organizationId: string,
    options: FindFlaresOptions = {},
  ): Promise<{ items: FlareMetadata[]; total: number }> {
    const page = options.page && options.page > 0 ? options.page : 1;
    const pageSize =
      options.pageSize && options.pageSize > 0 ? options.pageSize : 50;
    const where: Record<string, unknown> = { organizationId };
    if (options.incidentRef) {
      where.incidentRef = options.incidentRef;
    }

    const [entities, total] = await this.repo.findAndCount({
      where,
      order: { createdAt: "DESC" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return { items: entities.map((e) => this.toMetadata(e)), total };
  }

  async countByOrganization(organizationId: string): Promise<number> {
    // TypeORM excludes soft-deleted rows automatically (@DeleteDateColumn).
    return this.repo.count({ where: { organizationId } });
  }

  async sumBytesByOrganization(organizationId: string): Promise<number> {
    const row = await this.repo
      .createQueryBuilder("f")
      .select("COALESCE(SUM(f.size_bytes), 0)", "total")
      .where("f.organization_id = :organizationId", { organizationId })
      .andWhere("f.deleted_at IS NULL")
      .getRawOne<{ total: string }>();
    return Number(row?.total ?? 0);
  }

  async softDeleteOlderThan(cutoff: Date): Promise<number> {
    // Global sweep by age; soft delete sets deleted_at (archive bytes retained
    // until a hard purge). Org-agnostic because retention is a time policy.
    const res = await this.repo.softDelete({ createdAt: LessThan(cutoff) });
    return res.affected ?? 0;
  }

  async findPendingScan(
    limit: number,
  ): Promise<Array<{ id: string; organizationId: string }>> {
    const rows = await this.repo.find({
      where: { status: FLARE_STATUS_RECEIVED },
      order: { createdAt: "ASC" },
      take: limit > 0 ? limit : 50,
      select: { id: true, organizationId: true },
    });
    return rows.map((e) => ({ id: e.id, organizationId: e.organizationId }));
  }

  async updateStatus(
    organizationId: string,
    id: string,
    status: string,
  ): Promise<boolean> {
    const res = await this.repo.update({ id, organizationId }, { status });
    return (res.affected ?? 0) > 0;
  }
}
