import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import * as fs from "fs/promises";
import * as path from "path";
import * as os from "os";
import {
  renderAlertSnapshotSvg,
  AlertSnapshotInput,
} from "./AlertSnapshotRenderer";

export const ALERT_SNAPSHOT_SERVICE = Symbol("ALERT_SNAPSHOT_SERVICE");

export interface AlertSnapshotRef {
  organizationId: string;
  alertInstanceId: string;
}

export interface AlertSnapshotResult {
  /** Public URL to fetch the snapshot SVG. */
  url: string;
  /** Path relative to the configured storage root. */
  relativePath: string;
  /** Absolute on-disk path. */
  absolutePath: string;
  status: "present";
  generatedAt: Date;
  /** Inline SVG content (for email/webhook embedding). */
  svg: string;
}

/**
 * Generates, stores, and serves alert snapshot image artifacts.
 *
 * Snapshots are rendered as zero-dependency SVG (see AlertSnapshotRenderer) and
 * written to a configurable on-disk storage root. The public URL is built from
 * ALERT_SNAPSHOT_BASE_URL so chat-channel webhook payloads can reference it.
 *
 * A rolling cleanup is performed by AlertSnapshotCleanupScheduler which deletes
 * artifacts older than ALERT_SNAPSHOT_RETENTION_DAYS and marks the owning
 * AlertInstance as cleaned; the snapshot can then be regenerated on demand via
 * regenerate().
 */
export interface IAlertSnapshotService {
  generate(
    input: AlertSnapshotInput,
    ref: AlertSnapshotRef,
  ): Promise<AlertSnapshotResult>;

  regenerate(
    input: AlertSnapshotInput,
    ref: AlertSnapshotRef,
  ): Promise<AlertSnapshotResult>;

  readContent(
    ref: AlertSnapshotRef,
  ): Promise<{ svg: string; contentType: string } | null>;

  exists(ref: AlertSnapshotRef): Promise<boolean>;

  remove(ref: AlertSnapshotRef): Promise<void>;

  /** Configured retention window in days (ALERT_SNAPSHOT_RETENTION_DAYS). */
  getRetentionDays(): number;
}

@Injectable()
export class AlertSnapshotService implements IAlertSnapshotService {
  private readonly logger = new Logger(AlertSnapshotService.name);
  private readonly storageRoot: string;
  private readonly baseUrl: string;
  private readonly retentionDays: number;

  constructor(private readonly configService: ConfigService) {
    // Default to the OS temp dir (writable in hardened/read-only-rootfs
    // containers) — NOT process.cwd()/storage, which is /app and read-only on
    // the pod, causing EVERY snapshot write to fail (status=failed → SVG never
    // renders). Snapshots are regenerable on demand from stored metadata, so an
    // ephemeral temp dir is safe; override with ALERT_SNAPSHOT_STORAGE_PATH to
    // point at a persistent volume.
    this.storageRoot =
      this.configService.get<string>("ALERT_SNAPSHOT_STORAGE_PATH") ||
      path.join(os.tmpdir(), "telemetryflow", "alert-snapshots");
    this.baseUrl =
      this.configService.get<string>("ALERT_SNAPSHOT_BASE_URL") ||
      this.configService.get<string>("APP_URL") ||
      "http://localhost:3000";
    this.retentionDays = parseInt(
      this.configService.get<string>("ALERT_SNAPSHOT_RETENTION_DAYS") || "30",
      10,
    );
  }

  getRetentionDays(): number {
    return this.retentionDays;
  }

  getStorageRoot(): string {
    return this.storageRoot;
  }

  async generate(
    input: AlertSnapshotInput,
    ref: AlertSnapshotRef,
  ): Promise<AlertSnapshotResult> {
    return this.persist(input, ref);
  }

  async regenerate(
    input: AlertSnapshotInput,
    ref: AlertSnapshotRef,
  ): Promise<AlertSnapshotResult> {
    return this.persist(input, ref);
  }

  async readContent(
    ref: AlertSnapshotRef,
  ): Promise<{ svg: string; contentType: string } | null> {
    try {
      const absolutePath = this.toAbsolutePath(ref);
      const svg = await fs.readFile(absolutePath, "utf8");
      return { svg, contentType: "image/svg+xml" };
    } catch (error) {
      const msg = error instanceof Error ? error.message : "unknown";
      this.logger.debug(`Snapshot not readable for ${ref.alertInstanceId}: ${msg}`);
      return null;
    }
  }

  async exists(ref: AlertSnapshotRef): Promise<boolean> {
    try {
      await fs.access(this.toAbsolutePath(ref));
      return true;
    } catch {
      return false;
    }
  }

  async remove(ref: AlertSnapshotRef): Promise<void> {
    try {
      await fs.unlink(this.toAbsolutePath(ref));
    } catch (error) {
      const code = (error as NodeJS.ErrnoException)?.code;
      if (code !== "ENOENT") {
        this.logger.warn(
          `Failed to remove snapshot for ${ref.alertInstanceId}: ${
            error instanceof Error ? error.message : "unknown"
          }`,
        );
      }
    }
  }

  private async persist(
    input: AlertSnapshotInput,
    ref: AlertSnapshotRef,
  ): Promise<AlertSnapshotResult> {
    const svg = renderAlertSnapshotSvg(input);
    const relativePath = this.toRelativePath(ref);
    const absolutePath = path.join(this.storageRoot, relativePath);

    // Defense-in-depth: assert the resolved absolute path stays within the
    // configured storage root (guards against any future path-component injection).
    const resolvedRoot = path.resolve(this.storageRoot);
    const resolvedTarget = path.resolve(absolutePath);
    if (!resolvedTarget.startsWith(resolvedRoot + path.sep) && resolvedTarget !== resolvedRoot) {
      throw new Error("Snapshot path escapes the configured storage root");
    }

    await fs.mkdir(path.dirname(absolutePath), { recursive: true });
    await fs.writeFile(absolutePath, svg, "utf8");

    // Public URL points to the authenticated controller endpoint that serves
    // the SVG (GET /api/v2/alert-instances/:id/snapshot). This keeps snapshots
    // behind the org-scoped JWT guard (no unauthenticated static serving / IDOR).
    // Chat-channel image unfurls cannot send a Bearer token, so channels also
    // receive the inline `snapshotSvg` for embedding where supported (email).
    const url = `${this.baseUrl.replace(/\/$/, "")}/api/v2/alert-instances/${encodeURIComponent(ref.alertInstanceId)}/snapshot`;
    this.logger.log(
      `Wrote alert snapshot for instance ${ref.alertInstanceId} -> ${relativePath}`,
    );

    return {
      url,
      relativePath,
      absolutePath,
      status: "present",
      generatedAt: new Date(),
      svg,
    };
  }

  private toRelativePath(ref: AlertSnapshotRef): string {
    return path
      .join(ref.organizationId, `${ref.alertInstanceId}.svg`)
      .split(path.sep)
      .join("/");
  }

  private toAbsolutePath(ref: AlertSnapshotRef): string {
    return path.join(this.storageRoot, this.toRelativePath(ref));
  }
}
