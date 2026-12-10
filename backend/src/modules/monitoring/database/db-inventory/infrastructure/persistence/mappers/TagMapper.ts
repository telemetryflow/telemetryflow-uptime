import { InstanceTag } from '../../../domain/entities/InstanceTag';
import { DatabaseInstanceTagEntity } from '../entities/DatabaseInstanceTag.entity';

export class TagMapper {
  static toDomain(entity: DatabaseInstanceTagEntity): InstanceTag {
    return InstanceTag.create({
      id: entity.id,
      instanceId: entity.instanceId,
      key: entity.key,
      value: entity.value,
    });
  }

  static toEntity(tag: InstanceTag, instanceId: string): DatabaseInstanceTagEntity {
    const entity = new DatabaseInstanceTagEntity();
    entity.id = tag.id;
    entity.instanceId = instanceId;
    entity.key = tag.key;
    entity.value = tag.value;
    return entity;
  }

  static toDto(tag: InstanceTag): { id: string; instanceId: string; key: string; value: string } {
    return {
      id: tag.id,
      instanceId: tag.instanceId,
      key: tag.key,
      value: tag.value,
    };
  }
}
