import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
} from "typeorm";

@Entity("prediction_models")
@Index("idx_prediction_models_org_id", ["organizationId"])
@Index("idx_prediction_models_resource_type", ["resourceType"])
export class PredictionModelEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "organization_id", type: "uuid" })
  organizationId: string;

  @Column({ name: "workspace_id", type: "uuid", nullable: true })
  workspaceId?: string;

  @Column({ type: "varchar", length: 255 })
  name: string;

  @Column({ type: "text", nullable: true })
  description?: string;

  @Column({ name: "resource_type", type: "varchar", length: 20 })
  resourceType: string;

  @Column({ type: "varchar", length: 30, default: "linear-regression" })
  algorithm: string;

  @Column({ type: "jsonb", default: ["1h", "6h", "24h"] })
  horizons: string[];

  @Column({
    name: "lookback_multiplier",
    type: "decimal",
    precision: 4,
    scale: 2,
    default: 2.0,
  })
  lookbackMultiplier: number;

  @Column({
    name: "alert_threshold",
    type: "decimal",
    precision: 4,
    scale: 3,
    default: 0.9,
  })
  alertThreshold: number;

  @Column({
    name: "holt_winters_config",
    type: "jsonb",
    default: { alpha: 0.3, beta: 0.1, gamma: 0.1 },
  })
  holtWintersConfig: { alpha: number; beta: number; gamma: number };

  @Column({ name: "notification_channel_ids", type: "jsonb", default: [] })
  notificationChannelIds: string[];

  @Column({ name: "is_enabled", type: "boolean", default: true })
  isEnabled: boolean;

  @Column({ type: "varchar", length: 20, default: "initializing" })
  state: string;

  @Column({ name: "last_evaluated_at", type: "timestamptz", nullable: true })
  lastEvaluatedAt?: Date;

  @Column({ name: "error_message", type: "text", nullable: true })
  errorMessage?: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;

  @DeleteDateColumn({ name: "deleted_at", type: "timestamptz", nullable: true })
  deletedAt?: Date;
}
