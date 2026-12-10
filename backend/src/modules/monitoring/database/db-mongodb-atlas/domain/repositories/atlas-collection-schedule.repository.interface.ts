import { AtlasCollectionScheduleEntity } from "../entities/atlas-collection-schedule.entity";

export const ATLAS_COLLECTION_SCHEDULE_REPOSITORY = "ATLAS_COLLECTION_SCHEDULE_REPOSITORY";

export interface IAtlasCollectionScheduleRepository {
  findByConnection(connectionId: string): Promise<AtlasCollectionScheduleEntity[]>;
  findById(id: string): Promise<AtlasCollectionScheduleEntity | null>;
  findActive(): Promise<AtlasCollectionScheduleEntity[]>;
  findDueSchedules(now: Date): Promise<AtlasCollectionScheduleEntity[]>;
  save(entity: AtlasCollectionScheduleEntity): Promise<AtlasCollectionScheduleEntity>;
  saveBatch(entities: AtlasCollectionScheduleEntity[]): Promise<void>;
  updateLastRun(id: string, lastRunAt: Date, nextRunAt: Date, error?: string): Promise<void>;
  activate(id: string): Promise<void>;
  deactivate(id: string): Promise<void>;
  deactivateByConnection(connectionId: string): Promise<void>;
  softDelete(id: string): Promise<void>;
}
