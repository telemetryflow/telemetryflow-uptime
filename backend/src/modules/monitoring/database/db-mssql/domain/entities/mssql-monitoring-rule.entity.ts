import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
  ManyToOne,
  JoinColumn,
} from "typeorm";
import { MssqlInstanceEntity } from "./mssql-instance.entity";

export enum RuleOperator {
  GT = "gt",
  GTE = "gte",
  LT = "lt",
  LTE = "lte",
  EQ = "eq",
}

export enum RuleSeverity {
  INFO = "info",
  WARNING = "warning",
  CRITICAL = "critical",
}

@Entity("mssql_monitoring_rules")
@Index(["instanceId", "enabled"])
export class MssqlMonitoringRuleEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "instance_id", type: "uuid" })
  instanceId: string;

  @Column({ name: "metric_name", length: 255 })
  metricName: string;

  @Column({ type: "enum", enum: RuleOperator })
  operator: RuleOperator;

  @Column({ type: "float" })
  threshold: number;

  @Column({ name: "duration_seconds", default: 60 })
  durationSeconds: number;

  @Column({ type: "enum", enum: RuleSeverity })
  severity: RuleSeverity;

  @Column({ default: true })
  enabled: boolean;

  @Column({ name: "notification_channel_ids", type: "uuid", array: true, default: [] })
  notificationChannelIds: string[];

  @Column({ name: "cooldown_seconds", default: 300 })
  cooldownSeconds: number;

  @Column({ name: "organization_id", type: "uuid" })
  organizationId: string;

  @Column({ name: "workspace_id", type: "uuid", nullable: true })
  workspaceId: string;

  @Column({ name: "tenant_id", type: "uuid", nullable: true })
  tenantId: string;

  @ManyToOne(() => MssqlInstanceEntity, { onDelete: "CASCADE" })
  @JoinColumn({ name: "instance_id" })
  instance: MssqlInstanceEntity;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;

  @DeleteDateColumn({ name: "deleted_at", type: "timestamptz", nullable: true })
  deletedAt: Date;

  evaluate(currentValue: number): boolean {
    switch (this.operator) {
      case RuleOperator.GT: return currentValue > this.threshold;
      case RuleOperator.GTE: return currentValue >= this.threshold;
      case RuleOperator.LT: return currentValue < this.threshold;
      case RuleOperator.LTE: return currentValue <= this.threshold;
      case RuleOperator.EQ: return currentValue === this.threshold;
      default: return false;
    }
  }
}
