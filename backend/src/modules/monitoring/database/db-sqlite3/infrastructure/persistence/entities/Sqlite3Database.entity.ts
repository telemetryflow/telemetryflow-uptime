import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
} from "typeorm";

@Entity("sqlite3_databases")
@Index(["organizationId"])
@Index(["status"])
export class Sqlite3DatabaseEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "organization_id", type: "uuid" })
  organizationId: string;

  @Column({ name: "workspace_id", type: "uuid", nullable: true })
  workspaceId: string;

  @Column({ name: "name", length: 255 })
  name: string;

  @Column({ name: "file_path", length: 1024 })
  filePath: string;

  @Column({ name: "file_size", type: "bigint", default: 0 })
  fileSize: number;

  @Column({ name: "journal_mode", length: 32, default: "wal" })
  journalMode: string;

  @Column({ name: "page_count", default: 0 })
  pageCount: number;

  @Column({ name: "page_size", default: 4096 })
  pageSize: number;

  @Column({ name: "utilization_pct", type: "decimal", precision: 5, scale: 2, default: 0 })
  utilizationPct: number;

  @Column({ length: 32, default: "unknown" })
  status: string;

  @Column({ name: "last_seen_at", type: "timestamptz", nullable: true })
  lastSeenAt: Date;

  @Column({ type: "jsonb", nullable: true })
  metadata: Record<string, unknown>;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;

  @DeleteDateColumn({ name: "deleted_at", type: "timestamptz", nullable: true })
  deletedAt: Date;
}
