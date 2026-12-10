import { createHash } from "crypto";

/**
 * Builds a **genuinely valid** single-entry ZIP (STORED method) for mock flare
 * seed rows, so a seeded flare downloads as a real, extractable `.zip` and
 * satisfies the platform's `isZipArchive` magic check. Kept dependency-free and
 * deterministic (same input → same bytes → same digest) so the seed is
 * idempotent and unit-testable.
 *
 * This is mock/demo data only — never used on the real ingest path, which
 * accepts the agent's already-redacted archive verbatim.
 */

/** Standard CRC-32 (IEEE 802.3), computed without a lookup table. */
function crc32(buf: Buffer): number {
  let crc = ~0;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return (~crc) >>> 0;
}

/** Assemble a minimal, spec-valid ZIP containing one STORED entry. */
export function buildMockFlareZip(entryName: string, content: string): Buffer {
  const nameBuf = Buffer.from(entryName, "utf8");
  const data = Buffer.from(content, "utf8");
  const crc = crc32(data);

  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0); // local file header signature (PK\x03\x04)
  local.writeUInt16LE(20, 4); // version needed
  local.writeUInt16LE(0, 6); // general purpose flag
  local.writeUInt16LE(0, 8); // compression method: 0 = STORED
  local.writeUInt16LE(0, 10); // mod time
  local.writeUInt16LE(0, 12); // mod date
  local.writeUInt32LE(crc, 14);
  local.writeUInt32LE(data.length, 18); // compressed size
  local.writeUInt32LE(data.length, 22); // uncompressed size
  local.writeUInt16LE(nameBuf.length, 26);
  local.writeUInt16LE(0, 28); // extra field length
  const localHeader = Buffer.concat([local, nameBuf, data]);

  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0); // central dir header signature (PK\x01\x02)
  central.writeUInt16LE(20, 4); // version made by
  central.writeUInt16LE(20, 6); // version needed
  central.writeUInt16LE(0, 8); // flag
  central.writeUInt16LE(0, 10); // compression
  central.writeUInt16LE(0, 12); // mod time
  central.writeUInt16LE(0, 14); // mod date
  central.writeUInt32LE(crc, 16);
  central.writeUInt32LE(data.length, 20);
  central.writeUInt32LE(data.length, 24);
  central.writeUInt16LE(nameBuf.length, 28);
  central.writeUInt16LE(0, 30); // extra
  central.writeUInt16LE(0, 32); // comment
  central.writeUInt16LE(0, 34); // disk number start
  central.writeUInt16LE(0, 36); // internal attrs
  central.writeUInt32LE(0, 38); // external attrs
  central.writeUInt32LE(0, 42); // relative offset of local header
  const centralHeader = Buffer.concat([central, nameBuf]);

  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // end of central dir signature (PK\x05\x06)
  eocd.writeUInt16LE(0, 4); // disk number
  eocd.writeUInt16LE(0, 6); // disk with CD
  eocd.writeUInt16LE(1, 8); // CD records on this disk
  eocd.writeUInt16LE(1, 10); // total CD records
  eocd.writeUInt32LE(centralHeader.length, 12); // CD size
  eocd.writeUInt32LE(localHeader.length, 16); // CD offset
  eocd.writeUInt16LE(0, 20); // comment length

  return Buffer.concat([localHeader, centralHeader, eocd]);
}

export interface MockFlareArchive {
  buffer: Buffer;
  sha256: string;
}

/**
 * Build a mock flare archive and its (real) lowercase-hex SHA-256 digest. The
 * digest matches the bytes, so a seeded row is self-consistent with the
 * server-side checksum the ingest path would otherwise compute.
 */
export function mockFlareArchive(
  entryName: string,
  content: string,
): MockFlareArchive {
  const buffer = buildMockFlareZip(entryName, content);
  const sha256 = createHash("sha256").update(buffer).digest("hex");
  return { buffer, sha256 };
}
