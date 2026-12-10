import {
  Entity,
  Column,
  PrimaryColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";

@Entity("report_definitions")
@Index(["organizationId", "enabled"])
@Index(["organizationId", "schedule"])
@Index(["organizationId", "type"])
export class ReportDefinitionEntity {
  @PrimaryColumn("uuid")
  id: string;

  @Column({ name: "organization_id", type: "uuid" })
  @Index()
  organizationId: string;

  @Column({ name: "workspace_id", type: "uuid", nullable: true })
  workspaceId: string | null;

  @Column({ length: 255 })
  name: string;

  @Column({ type: "text", nullable: true })
  description: string | null;

  @Column({ length: 50 })
  type: string;

  @Column({ type: "jsonb", default: [] })
  sections: object[];

  @Column({ length: 20 })
  schedule: string;

  @Column({ name: "schedule_config", type: "jsonb", default: {} })
  scheduleConfig: Record<string, unknown>;

  @Column({ length: 20, default: "json" })
  format: string;

  @Column({ type: "jsonb", default: [] })
  recipients: string[];

  @Column({ name: "notification_channel_ids", type: "jsonb", default: [] })
  notificationChannelIds: string[];

  @Column({ type: "jsonb", default: {} })
  filters: Record<string, unknown>;

  @Column({ default: true })
  enabled: boolean;

  @Column({ name: "created_by", type: "uuid" })
  createdBy: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
