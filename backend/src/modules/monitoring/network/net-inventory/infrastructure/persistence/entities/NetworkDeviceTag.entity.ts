import {
  Entity, Column, PrimaryGeneratedColumn, CreateDateColumn,
  ManyToOne, JoinColumn, Index,
} from 'typeorm';
import { NetworkDeviceEntity } from './NetworkDevice.entity';

@Entity('network_device_tags')
@Index(['deviceId'])
export class NetworkDeviceTagEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'device_id', type: 'uuid' })
  deviceId: string;

  @Column({ length: 100 })
  key: string;

  @Column({ length: 255 })
  value: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @ManyToOne(() => NetworkDeviceEntity, (device) => device.tags, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'device_id' })
  device: NetworkDeviceEntity;
}
