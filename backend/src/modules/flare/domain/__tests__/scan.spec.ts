import { createHash } from "crypto";
import { evaluateFlareIntegrity } from "../scan";
import {
  FLARE_STATUS_QUARANTINED,
  FLARE_STATUS_SCANNED,
} from "../constants";

const ZIP = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x08]);
const ZIP_SHA = createHash("sha256").update(ZIP).digest("hex");

describe("evaluateFlareIntegrity", () => {
  it("passes a well-formed archive whose size and checksum match", () => {
    const outcome = evaluateFlareIntegrity({
      archive: ZIP,
      expectedSha256: ZIP_SHA,
      expectedSizeBytes: ZIP.length,
    });
    expect(outcome.status).toBe(FLARE_STATUS_SCANNED);
    expect(outcome.reason).toBeNull();
  });

  it("accepts an upper-cased expected checksum", () => {
    const outcome = evaluateFlareIntegrity({
      archive: ZIP,
      expectedSha256: ZIP_SHA.toUpperCase(),
      expectedSizeBytes: ZIP.length,
    });
    expect(outcome.status).toBe(FLARE_STATUS_SCANNED);
  });

  it("quarantines an empty archive", () => {
    const outcome = evaluateFlareIntegrity({
      archive: Buffer.alloc(0),
      expectedSha256: ZIP_SHA,
      expectedSizeBytes: 0,
    });
    expect(outcome.status).toBe(FLARE_STATUS_QUARANTINED);
    expect(outcome.reason).toBe("empty archive");
  });

  it("quarantines a non-zip payload", () => {
    const notZip = Buffer.from("definitely not a zip");
    const outcome = evaluateFlareIntegrity({
      archive: notZip,
      expectedSha256: createHash("sha256").update(notZip).digest("hex"),
      expectedSizeBytes: notZip.length,
    });
    expect(outcome.status).toBe(FLARE_STATUS_QUARANTINED);
    expect(outcome.reason).toBe("not a zip archive");
  });

  it("quarantines on a stored size mismatch", () => {
    const outcome = evaluateFlareIntegrity({
      archive: ZIP,
      expectedSha256: ZIP_SHA,
      expectedSizeBytes: ZIP.length + 1,
    });
    expect(outcome.status).toBe(FLARE_STATUS_QUARANTINED);
    expect(outcome.reason).toBe("size mismatch");
  });

  it("quarantines on a checksum mismatch", () => {
    const outcome = evaluateFlareIntegrity({
      archive: ZIP,
      expectedSha256: "0".repeat(64),
      expectedSizeBytes: ZIP.length,
    });
    expect(outcome.status).toBe(FLARE_STATUS_QUARANTINED);
    expect(outcome.reason).toBe("checksum mismatch");
  });
});
