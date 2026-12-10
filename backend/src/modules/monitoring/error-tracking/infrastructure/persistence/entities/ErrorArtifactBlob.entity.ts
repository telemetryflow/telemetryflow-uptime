import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
} from "typeorm";

/**
 * error_artifact_blobs — the gzipped body of a source-map / debug artifact
 * (spec §14.2), 1:1 with an error_artifacts row. See the 1711900000003 migration
 * for the S3/MinIO storage note: this PostgreSQL blob is the Phase-2 backing.
 */
@Entity("error_artifact_blobs")
export class ErrorArtifactBlobEntity {
  @PrimaryColumn({ name: "artifact_id", type: "uuid" })
  artifactId: string;

  @Column({ type: "bytea" })
  content: Buffer;

  @Column({ name: "content_encoding", type: "text", default: "gzip" })
  contentEncoding: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;
}
