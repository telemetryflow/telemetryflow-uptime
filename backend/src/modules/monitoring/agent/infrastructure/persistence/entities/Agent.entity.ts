import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
} from "typeorm";

@Entity("agents")
@Index(["organizationId", "deletedAt"])
@Index(["name", "organizationId", "deletedAt"])
@Index(["host", "organizationId", "deletedAt"])
@Index(["type", "organizationId", "deletedAt"])
@Index(["status", "organizationId", "deletedAt"])
export class AgentEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "varchar", length: 255 })
  name: string;

  @Column({ type: "varchar", length: 50 })
  type: string;

  @Column({ type: "varchar", length: 255 })
  host: string;

  @Column({ type: "integer", nullable: true })
  port: number;

  @Column({ type: "varchar", length: 20, default: "unknown" })
  status: string;

  @Column({ type: "varchar", length: 50, nullable: true })
  version: string;

  @Column({ type: "jsonb", default: {} })
  labels: Record<string, string>;

  @Column({ type: "jsonb", default: {} })
  config: Record<string, unknown>;

  @Column({ type: "timestamp", nullable: true, name: "last_heartbeat" })
  lastHeartbeat: Date;

  @Column({ type: "uuid", name: "organization_id" })
  organizationId: string;

  @Column({ type: "uuid", nullable: true, name: "workspace_id" })
  workspaceId: string;

  @Column({ type: "uuid", nullable: true, name: "tenant_id" })
  tenantId: string;

  @CreateDateColumn({ type: "timestamp", name: "created_at" })
  createdAt: Date;

  @UpdateDateColumn({ type: "timestamp", name: "updated_at" })
  updatedAt: Date;

  @DeleteDateColumn({ type: "timestamp", name: "deleted_at", nullable: true })
  deletedAt: Date;
}
