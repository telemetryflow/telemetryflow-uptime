import { InstanceTag } from '../entities/InstanceTag';

export interface IInstanceTagRepository {
  findByInstance(instanceId: string): Promise<InstanceTag[]>;
  save(tag: InstanceTag): Promise<void>;
  deleteByInstanceAndKey(instanceId: string, key: string): Promise<void>;
  replaceAllForInstance(instanceId: string, tags: Array<{ key: string; value: string }>): Promise<void>;
}

export const INSTANCE_TAG_REPOSITORY = 'IInstanceTagRepository';
