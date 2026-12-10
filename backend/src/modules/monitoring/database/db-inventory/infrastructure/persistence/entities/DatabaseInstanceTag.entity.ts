import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  ManyToOne,
  JoinColumn,
  Unique,
  Index,
} from 'typeorm';
import { DatabaseInstanceEntity } from './DatabaseInstance.entity';

@Entity('database_instance_tags')
@Unique(['instanceId', 'key'])
@Index(['instanceId'])
@Index(['key', 'value'])
export class DatabaseInstanceTagEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'instance_id', type: 'uuid' })
  instanceId: string;

  @ManyToOne(() => DatabaseInstanceEntity, (instance) => instance.tags, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'instance_id' })
  instance: DatabaseInstanceEntity;

  @Column({ length: 100 })
  key: string;

  @Column({ length: 255 })
  value: string;
}
