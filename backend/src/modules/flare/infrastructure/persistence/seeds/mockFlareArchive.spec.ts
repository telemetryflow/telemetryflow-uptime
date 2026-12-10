import { createHash } from "crypto";
import { buildMockFlareZip, mockFlareArchive } from "./mockFlareArchive";
import { isZipArchive } from "../../../domain/zip";

describe("mockFlareArchive", () => {
  it("produces bytes that begin with the ZIP local-file-header magic", () => {
    const buf = buildMockFlareZip("manifest.json", "{}");
    expect(buf.subarray(0, 4)).toEqual(Buffer.from([0x50, 0x4b, 0x03, 0x04]));
    // and the platform's own magic guard accepts it
    expect(isZipArchive(buf)).toBe(true);
  });

  it("ends with the end-of-central-directory record", () => {
    const buf = buildMockFlareZip("manifest.json", "hello");
    const eocd = buf.subarray(buf.length - 22, buf.length - 18);
    expect(eocd).toEqual(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  });

  it("is deterministic — identical input yields identical bytes and digest", () => {
    const a = mockFlareArchive("manifest.json", "same");
    const b = mockFlareArchive("manifest.json", "same");
    expect(a.buffer.equals(b.buffer)).toBe(true);
    expect(a.sha256).toBe(b.sha256);
  });

  it("distinct content yields distinct bytes and digests", () => {
    const a = mockFlareArchive("manifest.json", "one");
    const b = mockFlareArchive("manifest.json", "two");
    expect(a.buffer.equals(b.buffer)).toBe(false);
    expect(a.sha256).not.toBe(b.sha256);
  });

  it("returns a digest that matches the archive bytes", () => {
    const { buffer, sha256 } = mockFlareArchive("manifest.json", "payload");
    const expected = createHash("sha256").update(buffer).digest("hex");
    expect(sha256).toBe(expected);
    expect(sha256).toMatch(/^[a-f0-9]{64}$/);
  });

  it("embeds the entry name and content length in the header", () => {
    const content = "the-quick-brown-fox";
    const buf = buildMockFlareZip("manifest.json", content);
    // uncompressed size (offset 22) equals the content byte length (STORED)
    expect(buf.readUInt32LE(22)).toBe(Buffer.byteLength(content));
    // file name length (offset 26) equals "manifest.json".length
    expect(buf.readUInt16LE(26)).toBe("manifest.json".length);
  });
});
