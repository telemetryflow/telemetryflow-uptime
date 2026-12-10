import { isZipArchive } from "./zip";

describe("isZipArchive", () => {
  it("accepts a local-file-header zip (PK\\x03\\x04)", () => {
    expect(isZipArchive(Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x00]))).toBe(true);
  });

  it("accepts an empty-archive EOCD (PK\\x05\\x06)", () => {
    expect(isZipArchive(Buffer.from([0x50, 0x4b, 0x05, 0x06]))).toBe(true);
  });

  it("accepts a spanned marker (PK\\x07\\x08)", () => {
    expect(isZipArchive(Buffer.from([0x50, 0x4b, 0x07, 0x08]))).toBe(true);
  });

  it("rejects a non-zip payload", () => {
    expect(isZipArchive(Buffer.from("not a zip file"))).toBe(false);
  });

  it("rejects a PK prefix with an unknown third/fourth byte", () => {
    expect(isZipArchive(Buffer.from([0x50, 0x4b, 0x01, 0x02]))).toBe(false);
  });

  it("rejects a buffer shorter than the signature", () => {
    expect(isZipArchive(Buffer.from([0x50, 0x4b]))).toBe(false);
  });

  it("rejects an empty buffer", () => {
    expect(isZipArchive(Buffer.alloc(0))).toBe(false);
  });
});
