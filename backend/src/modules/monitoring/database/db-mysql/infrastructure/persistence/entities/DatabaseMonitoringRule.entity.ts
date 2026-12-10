import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from "typeorm";
import { DatabaseInstanceEntity } from "./DatabaseInstance.entity";

@Entity("database_monitoring_rules")
@Index("idx_db_rules_instance", ["instanceId", "enabled"])
export class DatabaseMonitoringRuleEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "instance_id", type: "uuid" })
  instanceId: string;

  @Column({ name: "metric_name", length: 255 })
  metricName: string;

  @Column({ length: 20, default: "gt" })
  operator: string;

  @Column({ type: "double precision" })
  threshold: number;

  @Column({ name: "duration_seconds", default: 0 })
  durationSeconds: number;

  @Column({ length: 20, default: "warning" })
  severity: string;

  @Column({ default: false })
  enabled: boolean;

  @Column({ name: "notification_channel_ids", type: "uuid", array: true, default: "{}" })
  notificationChannelIds: string[];

  @Column({ name: "cooldown_seconds", default: 300 })
  cooldownSeconds: number;

  @Column({ type: "text", nullable: true })
  description?: string;

  @Column({ name: "last_triggered_at", type: "timestamptz", nullable: true })
  lastTriggeredAt: Date;

  @Column({ name: "organization_id", type: "uuid" })
  organizationId: string;

  @Column({ name: "workspace_id", type: "uuid", nullable: true })
  workspaceId: string;

  @Column({ name: "tenant_id", type: "uuid", nullable: true })
  tenantId: string;

  @CreateDateColumn({ name: "created_at" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at" })
  updatedAt: Date;

  @DeleteDateColumn({ name: "deleted_at" })
  deletedAt: Date;

  @ManyToOne(() => DatabaseInstanceEntity)
  @JoinColumn({ name: "instance_id" })
  instance: DatabaseInstanceEntity;
}
