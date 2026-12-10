import {
  Entity,
  Column,
  PrimaryColumn,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from "typeorm";

/**
 * Persists a public-share record for a graph registry entry.
 * One row per (organizationId + graphId) pair.
 * The `publicToken` is the bearer key for the no-auth endpoint.
 */
@Entity("shared_graphs")
@Index(["publicToken"], { unique: true, where: '"public_token" IS NOT NULL' })
@Index(["shortCode"], { unique: true, where: '"short_code" IS NOT NULL' })
@Index(["organizationId", "graphId"], { unique: true })
export class SharedGraphEntity {
  @PrimaryColumn("uuid")
  id: string;

  @Column({ name: "organization_id", type: "uuid" })
  @Index()
  organizationId: string;

  @Column({ name: "workspace_id", type: "uuid", nullable: true })
  workspaceId: string | null;

  /** Graph registry ID (e.g. "HOM10005") */
  @Column({ name: "graph_id", length: 32 })
  graphId: string;

  /** Human-readable title snapshot (from definition.title at share time) */
  @Column({ length: 255 })
  title: string;

  /** Whether the public link is active */
  @Column({ name: "is_public", default: false })
  isPublic: boolean;

  /** 48-char hex token used in /public/graphs/:token */
  @Column({ name: "public_token", length: 64, nullable: true })
  publicToken: string | null;

  /** 8-char alphanumeric short code used in /s/:code → redirects to full public view */
  @Column({ name: "short_code", length: 12, nullable: true })
  shortCode: string | null;

  /** Optional expiry — null means never expires */
  @Column({ name: "expires_at", type: "timestamptz", nullable: true })
  expiresAt: Date | null;

  /** Snapshot of defaultQueries at share time (for public rendering) */
  @Column({ name: "default_queries", type: "jsonb", default: "[]" })
  defaultQueries: object[];

  @Column({ name: "created_by", type: "uuid" })
  createdBy: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
