import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
} from "typeorm";

@Entity("db_cockroachdb_instances")
export class CockroachDBInstance {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Index()
  @Column({ type: "uuid" })
  organizationId: string;

  @Column({ type: "uuid", nullable: true })
  workspaceId: string;

  @Column({ length: 255 })
  name: string;

  @Column({ length: 255, unique: false })
  clusterId: string;

  @Column({ type: "text", nullable: true })
  description: string;

  @Column({ length: 255 })
  host: string;

  @Column({ type: "integer", default: 26257 })
  sqlPort: number;

  @Column({ type: "integer", default: 8080 })
  adminPort: number;

  @Column({ type: "jsonb", nullable: true })
  nodes: Record<string, unknown> | null;

  @Column({ type: "jsonb", nullable: true })
  zoneConfigs: Record<string, unknown> | null;

  @Column({ length: 50, nullable: true })
  version: string;

  @Column({ length: 50, default: "unknown" })
  status: string;

  @Column({ type: "uuid", nullable: true })
  agentId: string;

  @Column({ type: "timestamptz", nullable: true })
  lastSeenAt: Date | null;

  @Column({ type: "jsonb", nullable: true })
  metadata: Record<string, unknown> | null;

  @CreateDateColumn({ name: "created_at" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at" })
  updatedAt: Date;

  @DeleteDateColumn({ name: "deleted_at" })
  deletedAt: Date | null;
}
