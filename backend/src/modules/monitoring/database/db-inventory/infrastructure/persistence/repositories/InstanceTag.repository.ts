import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { DatabaseInstanceTagEntity } from '../entities/DatabaseInstanceTag.entity';
import { InstanceTag } from '../../../domain/entities/InstanceTag';
import { IInstanceTagRepository } from '../../../domain/repositories/IInstanceTagRepository';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class InstanceTagRepository implements IInstanceTagRepository {
  constructor(
    @InjectRepository(DatabaseInstanceTagEntity)
    private readonly repo: Repository<DatabaseInstanceTagEntity>,
  ) {}

  async findByInstance(instanceId: string): Promise<InstanceTag[]> {
    const tags = await this.repo.find({ where: { instanceId } });
    return tags.map((t) => InstanceTag.create({ id: t.id, instanceId: t.instanceId, key: t.key, value: t.value }));
  }

  async save(tag: InstanceTag): Promise<void> {
    const entity = new DatabaseInstanceTagEntity();
    entity.id = tag.id;
    entity.instanceId = tag.instanceId;
    entity.key = tag.key;
    entity.value = tag.value;
    await this.repo.save(entity);
  }

  async deleteByInstanceAndKey(instanceId: string, key: string): Promise<void> {
    await this.repo.delete({ instanceId, key });
  }

  async replaceAllForInstance(
    instanceId: string,
    tags: Array<{ key: string; value: string }>,
  ): Promise<void> {
    await this.repo.manager.transaction(async (em) => {
      await em.delete(DatabaseInstanceTagEntity, { instanceId });
      if (tags.length > 0) {
        const entities = tags.map((t) => {
          const e = new DatabaseInstanceTagEntity();
          e.id = uuidv4();
          e.instanceId = instanceId;
          e.key = t.key;
          e.value = t.value;
          return e;
        });
        await em.save(DatabaseInstanceTagEntity, entities);
      }
    });
  }
}
