/**
 * DetectionRule TypeORM Entity
 */
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
} from "typeorm";

@Entity("detection_rules")
@Index("idx_detection_rules_org_state", ["organizationId", "state"])
@Index("idx_detection_rules_org_baseline", ["organizationId", "baselineStatus"])
export class DetectionRuleEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "organization_id", type: "uuid" })
  organizationId: string;

  @Column({ name: "workspace_id", type: "uuid", nullable: true })
  workspaceId?: string;

  @Column({ type: "varchar", length: 255 })
  name: string;

  @Column({ name: "metric_name", type: "varchar", length: 255 })
  metricName: string;

  @Column({
    name: "signal_type",
    type: "varchar",
    length: 50,
    default: "metric",
  })
  signalType: string;

  @Column({
    name: "detection_method",
    type: "varchar",
    length: 50,
    default: "z-score",
  })
  detectionMethod: string;

  @Column({ name: "lookback_weeks", type: "int", default: 4 })
  lookbackWeeks: number;

  @Column({ name: "temporal_segmentation", type: "boolean", default: true })
  temporalSegmentation: boolean;

  @Column({ name: "warning_sigma", type: "float", default: 3.0 })
  warningSigma: number;

  @Column({ name: "critical_sigma", type: "float", default: 5.0 })
  criticalSigma: number;

  @Column({ name: "min_data_points", type: "int", default: 30 })
  minDataPoints: number;

  @Column({ name: "stddev_floor", type: "float", default: 0.001 })
  stddevFloor: number;

  @Column({ name: "create_alert_on_anomaly", type: "boolean", default: true })
  createAlertOnAnomaly: boolean;

  @Column({ name: "notification_channel_ids", type: "jsonb", default: [] })
  notificationChannelIds: string[];

  @Column({ type: "varchar", length: 50, default: "initializing" })
  state: string;

  @Column({
    name: "baseline_status",
    type: "varchar",
    length: 50,
    default: "pending",
  })
  baselineStatus: string;

  @Column({ name: "last_evaluated_at", type: "timestamptz", nullable: true })
  lastEvaluatedAt?: Date;

  @Column({ name: "last_error_message", type: "text", nullable: true })
  lastErrorMessage?: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;

  @DeleteDateColumn({ name: "deleted_at", type: "timestamptz", nullable: true })
  deletedAt?: Date;
}
