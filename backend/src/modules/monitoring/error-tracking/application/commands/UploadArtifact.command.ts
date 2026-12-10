import type { ArtifactKind } from "../../domain/repositories/IErrorArtifactRepository";

/**
 * UploadArtifactCommand — spec §14.2 (source maps inject/upload). Stores a
 * release artifact (source map / ProGuard / dSYM) body + metadata.
 */
export class UploadArtifactCommand {
  constructor(
    public readonly tenantId: string,
    public readonly releaseVersion: string,
    public readonly input: {
      kind: ArtifactKind;
      name: string;
      debugId?: string | null;
      contentBase64: string;
    },
  ) {}
}
