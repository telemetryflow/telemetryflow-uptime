import { createHash } from "crypto";
import { isZipArchive } from "./zip";
import { FLARE_STATUS_QUARANTINED, FLARE_STATUS_SCANNED } from "./constants";

export interface FlareScanInput {
  archive: Buffer;
  expectedSha256: string;
  expectedSizeBytes: number;
}

export interface FlareScanOutcome {
  /** One of FLARE_STATUS_SCANNED | FLARE_STATUS_QUARANTINED. */
  status: string;
  /** Why the flare was quarantined, or null when it passed. */
  reason: string | null;
}

/**
 * Lightweight, NON-EXTRACTING integrity re-check of a stored flare blob. The
 * archive is opaque and already redacted by the agent, so this never opens or
 * decompresses it (no zip-slip / zip-bomb surface): it only re-verifies the ZIP
 * magic, the stored byte length, and the stored SHA-256 against the bytes.
 *
 * Pure function (no I/O) so the status-transition policy is unit-testable.
 */
export function evaluateFlareIntegrity(input: FlareScanInput): FlareScanOutcome {
  const { archive, expectedSha256, expectedSizeBytes } = input;

  if (!archive || archive.length === 0) {
    return { status: FLARE_STATUS_QUARANTINED, reason: "empty archive" };
  }
  if (!isZipArchive(archive)) {
    return { status: FLARE_STATUS_QUARANTINED, reason: "not a zip archive" };
  }
  if (archive.length !== expectedSizeBytes) {
    return { status: FLARE_STATUS_QUARANTINED, reason: "size mismatch" };
  }
  const digest = createHash("sha256").update(archive).digest("hex");
  if (digest !== expectedSha256.toLowerCase()) {
    return { status: FLARE_STATUS_QUARANTINED, reason: "checksum mismatch" };
  }
  return { status: FLARE_STATUS_SCANNED, reason: null };
}
