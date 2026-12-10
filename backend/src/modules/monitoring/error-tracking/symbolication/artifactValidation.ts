import { BadRequestException } from "@nestjs/common";
import type { ArtifactKind } from "../domain/repositories/IErrorArtifactRepository";

/** Decoded artifact bodies above this size are rejected. */
export const MAX_ARTIFACT_BYTES = 20 * 1024 * 1024; // 20 MB

export const ARTIFACT_KINDS: readonly ArtifactKind[] = [
  "sourcemap",
  "proguard",
  "dsym",
];

export function isArtifactKind(value: string): value is ArtifactKind {
  return (ARTIFACT_KINDS as readonly string[]).includes(value);
}

const BASE64_RE = /^[A-Za-z0-9+/]+={0,2}$/;

/**
 * Validate + decode a base64 artifact body. Pure (throws BadRequestException on
 * invalid/empty/oversized input) so it is unit-testable without a DB.
 */
export function decodeArtifactContent(
  contentBase64: string,
  maxBytes: number = MAX_ARTIFACT_BYTES,
): Buffer {
  if (typeof contentBase64 !== "string" || contentBase64.trim().length === 0) {
    throw new BadRequestException("Artifact content is empty");
  }
  const cleaned = contentBase64.replace(/\s+/g, "");
  if (cleaned.length % 4 !== 0 || !BASE64_RE.test(cleaned)) {
    throw new BadRequestException("Artifact content is not valid base64");
  }
  const buf = Buffer.from(cleaned, "base64");
  // Round-trip guard: Buffer.from silently drops invalid trailing chars.
  if (buf.length === 0) {
    throw new BadRequestException("Artifact content decoded to empty bytes");
  }
  if (buf.length > maxBytes) {
    throw new BadRequestException(
      `Artifact too large: ${buf.length} bytes (max ${maxBytes})`,
    );
  }
  return buf;
}
