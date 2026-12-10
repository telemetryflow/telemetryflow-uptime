import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
  Unique,
} from "typeorm";

/**
 * error_artifacts — source map / proguard / dSYM metadata for a release
 * (spec §6.3). The artifact body lives in object storage; this row keeps the
 * storage key, debug id and size.
 */
@Entity("error_artifacts")
@Unique(["releaseId", "kind", "name"])
@Index(["releaseId"])
export class ErrorArtifactEntity {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ name: "release_id", type: "uuid" })
  releaseId: string;

  @Column({ type: "text" })
  kind: string;

  @Column({ type: "text" })
  name: string;

  @Column({ name: "debug_id", type: "uuid", nullable: true })
  debugId: string | null;

  @Column({ name: "storage_key", type: "text" })
  storageKey: string;

  @Column({ name: "size_bytes", type: "bigint" })
  sizeBytes: string;

  @CreateDateColumn({ name: "uploaded_at", type: "timestamptz" })
  uploadedAt: Date;
}
