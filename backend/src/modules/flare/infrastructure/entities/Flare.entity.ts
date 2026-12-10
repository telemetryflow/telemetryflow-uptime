import {
  Entity,
  Column,
  PrimaryColumn,
  CreateDateColumn,
  DeleteDateColumn,
  Index,
} from "typeorm";

/**
 * irm_flares — one redacted diagnostic bundle uploaded by a TFO Agent.
 *
 * v1 stores the archive bytes inline in PostgreSQL (`archive bytea`). The column
 * is `select: false`, so list/detail reads never pull the blob; only the explicit
 * download path selects it. `storage_backend`/`storage_key` are carried so a later
 * move to object storage is additive (the read path stays backend-agnostic).
 */
@Entity("irm_flares")
@Index("IDX_irm_flares_org_created", ["organizationId", "createdAt"])
@Index("IDX_irm_flares_org_incident", ["organizationId", "incidentId"])
@Index("UQ_irm_flares_org_sha", ["organizationId", "sha256"], {
  unique: true,
  where: "deleted_at IS NULL",
})
export class FlareEntity {
  @PrimaryColumn("uuid")
  id: string;

  @Column({ name: "organization_id", type: "uuid" })
  @Index()
  organizationId: string;

  /** Platform incident id, when a flare is correlated to one (reserved; v1 null). */
  @Column({ name: "incident_id", type: "uuid", nullable: true })
  incidentId: string | null;

  /** Operator-supplied free-form incident/case tag (e.g. INC-4821). */
  @Column({ name: "incident_ref", type: "varchar", length: 128, nullable: true })
  incidentRef: string | null;

  @Column({ type: "varchar", length: 255 })
  filename: string;

  @Column({ name: "size_bytes", type: "int" })
  sizeBytes: number;

  @Column({ type: "char", length: 64 })
  sha256: string;

  @Column({ type: "varchar", length: 255 })
  hostname: string;

  /** The ingestion key id that uploaded the flare (provenance). */
  @Column({ name: "agent_key_id", type: "uuid" })
  agentKeyId: string;

  @Column({ name: "storage_backend", type: "varchar", length: 16, default: "db" })
  storageBackend: string;

  @Column({ name: "storage_key", type: "text", nullable: true })
  storageKey: string | null;

  /** Opaque, already-redacted archive. Never selected unless downloading. */
  @Column({ type: "bytea", select: false })
  archive: Buffer;

  @Column({ type: "varchar", length: 16, default: "received" })
  status: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @DeleteDateColumn({ name: "deleted_at", type: "timestamptz", nullable: true })
  deletedAt: Date | null;
}
