import {
  Entity,
  Column,
  PrimaryColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";

@Entity("dashboards")
@Index(["organizationId", "name"], { unique: true })
@Index(["organizationId", "isFavorite"])
@Index(["publicToken"], { unique: true, where: '"public_token" IS NOT NULL' })
export class DashboardEntity {
  @PrimaryColumn("uuid")
  id: string;

  @Column({ name: "organization_id", type: "uuid" })
  @Index()
  organizationId: string;

  @Column({ name: "workspace_id", type: "uuid", nullable: true })
  @Index()
  workspaceId: string | null;

  @Column({ length: 255 })
  name: string;

  @Column({ type: "text", nullable: true })
  description: string | null;

  @Column({ type: "jsonb", default: { type: "grid", columns: 24 } })
  layout: object;

  @Column({ type: "jsonb", default: [] })
  widgets: object[];

  @Column({ type: "jsonb", default: [] })
  variables: object[];

  @Column({
    name: "time_range",
    type: "jsonb",
    default: { from: "now-1h", to: "now" },
  })
  timeRange: object;

  @Column({ name: "refresh_interval", type: "integer", default: 0 })
  refreshInterval: number;

  @Column({ type: "text", array: true, default: "{}" })
  tags: string[];

  @Column({ name: "is_public", default: false })
  isPublic: boolean;

  @Column({ name: "public_token", length: 64, nullable: true })
  publicToken: string | null;

  @Column({ name: "export_token", length: 64, nullable: true })
  @Index({ unique: true, where: '"export_token" IS NOT NULL' })
  exportToken: string | null;

  @Column({ name: "is_favorite", default: false })
  isFavorite: boolean;

  @Column({ type: "integer", default: 1 })
  version: number;

  @Column({ name: "created_by", type: "uuid" })
  createdBy: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
