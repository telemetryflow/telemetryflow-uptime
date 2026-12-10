import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  OneToMany,
} from "typeorm";
import { TsdbHypertableSnapshotEntity } from "./TsdbHypertableSnapshot.entity";
import { TsdbJobSnapshotEntity } from "./TsdbJobSnapshot.entity";

@Entity("tsdb_instances")
export class TsdbInstanceEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ length: 255 })
  name: string;

  @Column({ length: 255 })
  host: string;

  @Column({ default: 5432 })
  port: number;

  @Column({ name: "database_name", length: 255 })
  databaseName: string;

  @Column({ name: "pg_version", length: 50, nullable: true })
  pgVersion: string;

  @Column({ name: "tsdb_version", length: 50, nullable: true })
  tsdbVersion: string;

  @Column({
    type: "enum",
    enum: ["healthy", "warning", "critical", "unknown", "offline"],
    default: "unknown",
  })
  status: string;

  @Column({ name: "is_distributed", default: false })
  isDistributed: boolean;

  @Column({ name: "last_seen_at", type: "timestamptz", nullable: true })
  lastSeenAt: Date;

  @Column({ type: "jsonb", default: {} })
  tags: Record<string, string>;

  @Column({ name: "organization_id" })
  organizationId: string;

  @Column({ name: "workspace_id", nullable: true })
  workspaceId: string;

  @Column({ name: "tenant_id", nullable: true })
  tenantId: string;

  @CreateDateColumn({ name: "created_at" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at" })
  updatedAt: Date;

  @DeleteDateColumn({ name: "deleted_at" })
  deletedAt: Date;

  @OneToMany(() => TsdbHypertableSnapshotEntity, (h) => h.instance)
  hypertableSnapshots: TsdbHypertableSnapshotEntity[];

  @OneToMany(() => TsdbJobSnapshotEntity, (j) => j.instance)
  jobSnapshots: TsdbJobSnapshotEntity[];
}
