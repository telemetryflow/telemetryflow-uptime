import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { DatabaseInstanceEntity } from './DatabaseInstance.entity';

@Entity('db_pg_instance_tags')
@Index('idx_db_pg_instance_tags_unique', ['instanceId', 'key'], { unique: true })
export class DatabaseInstanceTagEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  instanceId: string;

  @Column({ length: 255 })
  key: string;

  @Column({ length: 1024, nullable: true })
  value: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @ManyToOne(() => DatabaseInstanceEntity, (instance) => instance.tags, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'instance_id' })
  instance: DatabaseInstanceEntity;
}
