export const ERROR_ARTIFACT_REPOSITORY = "ERROR_ARTIFACT_REPOSITORY";

/** Artifact metadata row (NO blob body) — snake_case to match the API envelope. */
export interface ArtifactMetaRow {
  id: string;
  release: string;
  kind: string;
  name: string;
  debug_id: string | null;
  size_bytes: number;
  uploaded_at: string | null;
  content_encoding: string;
}

export type ArtifactKind = "sourcemap" | "proguard" | "dsym";

export interface UpsertArtifactInput {
  kind: ArtifactKind;
  name: string;
  debugId?: string | null;
  /** Base64 of the raw artifact body (e.g. a .map file). */
  contentBase64: string;
}

/**
 * Release artifact storage (spec §14.2). Metadata lives in error_artifacts; the
 * gzipped body lives in error_artifact_blobs (PostgreSQL today, S3/MinIO later).
 * All operations are tenant-scoped via the release's project.
 */
export interface IErrorArtifactRepository {
  upsertArtifact(
    tenantId: string,
    releaseVersion: string,
    input: UpsertArtifactInput,
  ): Promise<ArtifactMetaRow>;
  listArtifacts(
    tenantId: string,
    releaseVersion: string,
  ): Promise<ArtifactMetaRow[]>;
  /**
   * Return the decompressed source-map JSON string for a release. When `name`
   * is omitted, the first `sourcemap`-kind artifact for the release is used.
   * Null if the release/artifact is unknown.
   */
  getArtifactMap(
    tenantId: string,
    releaseVersion: string,
    name?: string,
  ): Promise<string | null>;
}
