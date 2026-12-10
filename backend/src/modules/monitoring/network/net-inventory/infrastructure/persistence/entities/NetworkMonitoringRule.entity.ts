import {
  Entity, Column, PrimaryGeneratedColumn, CreateDateColumn,
  UpdateDateColumn, ManyToOne, JoinColumn, Index,
} from 'typeorm';
import { NetworkDeviceEntity } from './NetworkDevice.entity';

@Entity('network_monitoring_rules')
@Index(['deviceId'])
export class NetworkMonitoringRuleEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'device_id', type: 'uuid' })
  deviceId: string;

  @Column({ length: 100 })
  metric: string;

  @Column({ length: 20 })
  operator: string;

  @Column({ type: 'float' })
  threshold: number;

  @Column({ length: 20, default: 'warning' })
  severity: string;

  @Column({ default: true })
  enabled: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;

  @ManyToOne(() => NetworkDeviceEntity, (device) => device.rules, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'device_id' })
  device: NetworkDeviceEntity;
}
