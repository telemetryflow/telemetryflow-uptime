import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createHash } from "crypto";
import {
  FLARE_REPOSITORY,
  FlareMetadata,
  IFlareRepository,
} from "../../domain/repositories/IFlareRepository";
import {
  DEFAULT_FLARE_MAX_BYTES_PER_ORG,
  DEFAULT_FLARE_MAX_PER_ORG,
  FLARE_STORAGE_DB,
  MAX_FLARE_BYTES,
} from "../../domain/constants";
import {
  INCIDENT_LOOKUP_PORT,
  IIncidentLookupPort,
} from "../../domain/ports/IIncidentLookupPort";
import { isZipArchive } from "../../domain/zip";
import { sanitizeFilename } from "../../presentation/util/sanitizeFilename";

/**
 * The uploaded multipart file, as multer's memoryStorage populates it. Declared
 * locally so the module does not depend on `@types/multer`.
 */
export interface UploadedFlareFile {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
  fieldname: string;
}

export interface IngestFlareInput {
  organizationId: string;
  agentKeyId: string;
  file?: UploadedFlareFile;
  sha256: string;
  hostname: string;
  incident: string | null;
}

export interface FlareIngestResult {
  id: string;
  created: boolean;
  incidentRef: string | null;
  incidentId: string | null;
  sizeBytes: number;
  sha256: string;
  hostname: string;
  status: string;
  createdAt: Date;
}

function isUniqueViolation(error: unknown): boolean {
  const e = error as { code?: string; driverError?: { code?: string } };
  return e?.code === "23505" || e?.driverError?.code === "23505";
}

/**
 * FlareIngestService — the agent-facing write path for `POST /api/v2/irm/flares`.
 *
 * Validates the uploaded archive (present, zip, within the size cap, checksum
 * matches) and persists it, organization-scoped. The archive is stored as an
 * opaque, already-redacted blob and is NEVER opened/extracted here. Re-uploading
 * the same bytes is idempotent (dedup by organization + sha256).
 *
 * The per-org ingest throttle is enforced upstream by FlareRateLimitGuard
 * (before multer buffers the body), not here.
 */
@Injectable()
export class FlareIngestService {
  private readonly logger = new Logger(FlareIngestService.name);

  constructor(
    @Inject(FLARE_REPOSITORY)
    private readonly repo: IFlareRepository,
    @Inject(INCIDENT_LOOKUP_PORT)
    private readonly incidentLookup: IIncidentLookupPort,
    private readonly config: ConfigService,
  ) {}

  async ingest(input: IngestFlareInput): Promise<FlareIngestResult> {
    const file = input.file;
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new BadRequestException("Missing required file field 'flare'");
    }

    const bytes = file.buffer.length;
    if (bytes > MAX_FLARE_BYTES) {
      throw new PayloadTooLargeException(
        "Flare archive exceeds the maximum allowed size",
      );
    }
    if (!isZipArchive(file.buffer)) {
      throw new UnsupportedMediaTypeException("Flare must be a ZIP archive");
    }

    const digest = createHash("sha256").update(file.buffer).digest("hex");
    if (digest !== input.sha256.toLowerCase()) {
      throw new BadRequestException(
        "Checksum mismatch: sha256 does not match the uploaded archive",
      );
    }

    // Idempotency: a re-upload of identical bytes returns the existing reference.
    const existing = await this.repo.findByChecksum(
      input.organizationId,
      digest,
    );
    if (existing) {
      return this.toResult(existing, false);
    }

    // Per-org quota (a genuinely new flare only; dedup re-uploads are exempt).
    await this.enforceQuota(input.organizationId, bytes);

    const incidentRef = input.incident?.trim() || null;
    // Best-effort auto-link to an open incident in the SAME org (null if none).
    const incidentId = incidentRef
      ? await this.incidentLookup.findOpenIncidentId(
          input.organizationId,
          incidentRef,
        )
      : null;
    try {
      const created = await this.repo.create({
        organizationId: input.organizationId,
        incidentRef,
        incidentId,
        filename: sanitizeFilename(file.originalname),
        sizeBytes: bytes,
        sha256: digest,
        hostname: input.hostname,
        agentKeyId: input.agentKeyId,
        storageBackend: FLARE_STORAGE_DB,
        archive: file.buffer,
      });
      this.logger.log(
        `flare stored org=${input.organizationId} id=${created.id} bytes=${bytes}`,
      );
      return this.toResult(created, true);
    } catch (error) {
      // Lost an idempotency race: another request stored the same bytes first.
      if (isUniqueViolation(error)) {
        const dup = await this.repo.findByChecksum(
          input.organizationId,
          digest,
        );
        if (dup) {
          return this.toResult(dup, false);
        }
      }
      throw error;
    }
  }

  /**
   * Reject a NEW flare that would push the org past its configured quota. Caps
   * are rejected (not evicted) so a stored flare that may be tied to an open
   * incident is never silently deleted; retention ages flares out instead.
   */
  private async enforceQuota(
    organizationId: string,
    incomingBytes: number,
  ): Promise<void> {
    const maxPerOrg = Number(
      this.config.get("FLARE_MAX_PER_ORG") ?? DEFAULT_FLARE_MAX_PER_ORG,
    );
    if (Number.isFinite(maxPerOrg) && maxPerOrg > 0) {
      const count = await this.repo.countByOrganization(organizationId);
      if (count >= maxPerOrg) {
        throw new HttpException(
          `Organization flare quota exceeded (max ${maxPerOrg}); existing flares must age out via retention or be removed`,
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    const maxBytes = Number(
      this.config.get("FLARE_MAX_BYTES_PER_ORG") ??
        DEFAULT_FLARE_MAX_BYTES_PER_ORG,
    );
    if (Number.isFinite(maxBytes) && maxBytes > 0) {
      const used = await this.repo.sumBytesByOrganization(organizationId);
      if (used + incomingBytes > maxBytes) {
        throw new HttpException(
          `Organization flare storage quota exceeded (max ${maxBytes} bytes)`,
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }
  }

  private toResult(meta: FlareMetadata, created: boolean): FlareIngestResult {
    return {
      id: meta.id,
      created,
      incidentRef: meta.incidentRef,
      incidentId: meta.incidentId,
      sizeBytes: meta.sizeBytes,
      sha256: meta.sha256,
      hostname: meta.hostname,
      status: meta.status,
      createdAt: meta.createdAt,
    };
  }
}
