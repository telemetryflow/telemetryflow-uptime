import { Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { gzipSync, gunzipSync } from "node:zlib";
import {
  IErrorArtifactRepository,
  ERROR_ARTIFACT_REPOSITORY,
  ArtifactMetaRow,
  UpsertArtifactInput,
} from "../../domain/repositories/IErrorArtifactRepository";
import { decodeArtifactContent } from "../../symbolication/artifactValidation";
import {
  ErrorReleaseEntity,
  ErrorProjectEntity,
  ErrorArtifactEntity,
  ErrorArtifactBlobEntity,
} from "./entities";

/**
 * PostgreSQL repository for release artifacts (spec §14.2). Metadata →
 * error_artifacts; gzipped body → error_artifact_blobs. Tenant-scoped via the
 * release's project (error_projects.tenant_id). See the 1711900000003 migration
 * for the S3/MinIO production-storage note.
 */
@Injectable()
export class ErrorArtifactRepository implements IErrorArtifactRepository {
  private readonly logger = new Logger(ErrorArtifactRepository.name);

  constructor(
    @InjectRepository(ErrorReleaseEntity)
    private readonly releases: Repository<ErrorReleaseEntity>,
    @InjectRepository(ErrorArtifactEntity)
    private readonly artifacts: Repository<ErrorArtifactEntity>,
    @InjectRepository(ErrorArtifactBlobEntity)
    private readonly blobs: Repository<ErrorArtifactBlobEntity>,
  ) {}

  /** Resolve a release id for (tenant, version); null if unknown. */
  private async resolveReleaseId(
    tenantId: string,
    version: string,
  ): Promise<string | null> {
    const row = await this.releases
      .createQueryBuilder("r")
      .innerJoin(ErrorProjectEntity, "p", "p.id = r.project_id")
      .where("p.tenant_id = :tenantId", { tenantId })
      .andWhere("r.version = :version", { version })
      .select("r.id", "id")
      .limit(1)
      .getRawOne<{ id: string }>();
    return row?.id ?? null;
  }

  private toRow(
    version: string,
    a: ErrorArtifactEntity,
    encoding: string,
  ): ArtifactMetaRow {
    return {
      id: a.id,
      release: version,
      kind: a.kind,
      name: a.name,
      debug_id: a.debugId,
      size_bytes: Number(a.sizeBytes) || 0,
      uploaded_at: a.uploadedAt ? a.uploadedAt.toISOString() : null,
      content_encoding: encoding,
    };
  }

  async upsertArtifact(
    tenantId: string,
    releaseVersion: string,
    input: UpsertArtifactInput,
  ): Promise<ArtifactMetaRow> {
    const releaseId = await this.resolveReleaseId(tenantId, releaseVersion);
    if (!releaseId) {
      throw new Error(`Release not found: ${releaseVersion}`);
    }

    const raw = decodeArtifactContent(input.contentBase64);
    const gz = gzipSync(raw);
    const storageKey = `${releaseId}/${input.kind}/${input.name}`;

    const existing = await this.artifacts.findOne({
      where: { releaseId, kind: input.kind, name: input.name },
    });

    let saved: ErrorArtifactEntity;
    if (existing) {
      existing.debugId = input.debugId ?? existing.debugId;
      existing.storageKey = storageKey;
      existing.sizeBytes = String(raw.length);
      saved = await this.artifacts.save(existing);
    } else {
      saved = await this.artifacts.save(
        this.artifacts.create({
          releaseId,
          kind: input.kind,
          name: input.name,
          debugId: input.debugId ?? null,
          storageKey,
          sizeBytes: String(raw.length),
        }),
      );
    }

    // Blob PK == artifact id, so save() upserts the body.
    await this.blobs.save(
      this.blobs.create({
        artifactId: saved.id,
        content: gz,
        contentEncoding: "gzip",
      }),
    );

    this.logger.debug(
      `Stored artifact ${input.kind}/${input.name} (${raw.length} bytes) for ${releaseVersion}`,
    );
    return this.toRow(releaseVersion, saved, "gzip");
  }

  async listArtifacts(
    tenantId: string,
    releaseVersion: string,
  ): Promise<ArtifactMetaRow[]> {
    const releaseId = await this.resolveReleaseId(tenantId, releaseVersion);
    if (!releaseId) return [];
    const rows = await this.artifacts.find({
      where: { releaseId },
      order: { uploadedAt: "DESC" },
    });
    return rows.map((a) => this.toRow(releaseVersion, a, "gzip"));
  }

  async getArtifactMap(
    tenantId: string,
    releaseVersion: string,
    name?: string,
  ): Promise<string | null> {
    const releaseId = await this.resolveReleaseId(tenantId, releaseVersion);
    if (!releaseId) return null;

    const artifact = await this.artifacts.findOne({
      where: name
        ? { releaseId, name }
        : { releaseId, kind: "sourcemap" },
      order: { uploadedAt: "DESC" },
    });
    if (!artifact) return null;

    const blob = await this.blobs.findOne({
      where: { artifactId: artifact.id },
    });
    if (!blob) return null;

    try {
      const bytes =
        blob.contentEncoding === "gzip"
          ? gunzipSync(blob.content)
          : blob.content;
      return bytes.toString("utf8");
    } catch (error) {
      this.logger.error(
        `getArtifactMap decompress failed for ${releaseVersion}/${artifact.name}: ${(error as Error).message}`,
      );
      return null;
    }
  }
}

export { ERROR_ARTIFACT_REPOSITORY };
