/**
 * Minimal ZIP sniff: a flare archive must begin with a PK signature. We accept
 * the local-file-header (`PK\x03\x04`), the empty-archive end-of-central-directory
 * (`PK\x05\x06`) and the spanned marker (`PK\x07\x08`) so a well-formed zip is
 * never rejected, while anything that is not a zip is refused before storage.
 *
 * This is a content-type guard, NOT an extraction: the archive is never opened.
 */
export function isZipArchive(buffer: Buffer): boolean {
  if (!buffer || buffer.length < 4) {
    return false;
  }
  if (buffer[0] !== 0x50 || buffer[1] !== 0x4b) {
    return false;
  }
  const third = buffer[2];
  const fourth = buffer[3];
  return (
    (third === 0x03 && fourth === 0x04) ||
    (third === 0x05 && fourth === 0x06) ||
    (third === 0x07 && fourth === 0x08)
  );
}
