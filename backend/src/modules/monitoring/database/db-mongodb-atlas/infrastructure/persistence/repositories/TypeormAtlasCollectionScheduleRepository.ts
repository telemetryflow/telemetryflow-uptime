import { Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, LessThanOrEqual } from "typeorm";
import { AtlasCollectionScheduleEntity } from "../../../domain/entities/atlas-collection-schedule.entity";
import { IAtlasCollectionScheduleRepository } from "../../../domain/repositories/atlas-collection-schedule.repository.interface";

@Injectable()
export class TypeormAtlasCollectionScheduleRepository
  implements IAtlasCollectionScheduleRepository
{
  private readonly logger = new Logger(TypeormAtlasCollectionScheduleRepository.name);

  constructor(
    @InjectRepository(AtlasCollectionScheduleEntity)
    private readonly repo: Repository<AtlasCollectionScheduleEntity>,
  ) {}

  async findByConnection(connectionId: string): Promise<AtlasCollectionScheduleEntity[]> {
    return this.repo.find({
      where: { connectionId },
      order: { nextRunAt: "ASC" },
    });
  }

  async findById(id: string): Promise<AtlasCollectionScheduleEntity | null> {
    return this.repo.findOne({ where: { id } });
  }

  async findDueSchedules(now: Date): Promise<AtlasCollectionScheduleEntity[]> {
    return this.repo.find({
      where: {
        isActive: true,
        nextRunAt: LessThanOrEqual(now),
      },
      order: { nextRunAt: "ASC" },
    });
  }

  async save(entity: AtlasCollectionScheduleEntity): Promise<AtlasCollectionScheduleEntity> {
    return this.repo.save(entity);
  }

  async updateLastRun(
    id: string,
    lastRunAt: Date,
    nextRunAt: Date,
    error?: string,
  ): Promise<void> {
    const updateData: Partial<AtlasCollectionScheduleEntity> = {
      lastRunAt,
      nextRunAt,
      lastError: error ?? null,
    };
    await this.repo.update(id, updateData);
  }

  async activate(id: string): Promise<void> {
    await this.repo.update(id, { isActive: true });
  }

  async deactivate(id: string): Promise<void> {
    await this.repo.update(id, { isActive: false });
  }

  async deactivateByConnection(connectionId: string): Promise<void> {
    await this.repo.update({ connectionId, isActive: true }, { isActive: false });
  }

  async softDelete(id: string): Promise<void> {
    await this.repo.delete(id);
  }

  async findActive(): Promise<AtlasCollectionScheduleEntity[]> {
    return this.repo.find({ where: { isActive: true } });
  }

  async saveBatch(entities: AtlasCollectionScheduleEntity[]): Promise<void> {
    await this.repo.save(entities);
  }
}
