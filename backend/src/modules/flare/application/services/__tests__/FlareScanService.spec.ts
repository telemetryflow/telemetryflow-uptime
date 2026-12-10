import { createHash } from "crypto";
import { FlareScanService } from "../FlareScanService";
import { IFlareRepository } from "../../../domain/repositories/IFlareRepository";
import {
  FLARE_STATUS_QUARANTINED,
  FLARE_STATUS_SCANNED,
} from "../../../domain/constants";

const ZIP = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x08]);
const ZIP_SHA = createHash("sha256").update(ZIP).digest("hex");

function archiveRecord(over: Partial<{
  archive: Buffer;
  sha256: string;
  sizeBytes: number;
}> = {}) {
  return {
    archive: ZIP,
    sha256: ZIP_SHA,
    sizeBytes: ZIP.length,
    ...over,
  };
}

function build() {
  const repo = {
    findArchive: jest.fn(),
    updateStatus: jest.fn().mockResolvedValue(true),
    findPendingScan: jest.fn().mockResolvedValue([]),
  } as unknown as jest.Mocked<IFlareRepository>;
  const service = new FlareScanService(repo);
  return { service, repo };
}

describe("FlareScanService", () => {
  describe("scanOne", () => {
    it("moves a sound flare received → scanned", async () => {
      const { service, repo } = build();
      repo.findArchive.mockResolvedValue(archiveRecord() as never);

      const status = await service.scanOne("org-1", "flare-1");

      expect(status).toBe(FLARE_STATUS_SCANNED);
      expect(repo.updateStatus).toHaveBeenCalledWith(
        "org-1",
        "flare-1",
        FLARE_STATUS_SCANNED,
      );
    });

    it("moves a corrupt flare received → quarantined", async () => {
      const { service, repo } = build();
      repo.findArchive.mockResolvedValue(
        archiveRecord({ sha256: "0".repeat(64) }) as never,
      );

      const status = await service.scanOne("org-1", "flare-1");

      expect(status).toBe(FLARE_STATUS_QUARANTINED);
      expect(repo.updateStatus).toHaveBeenCalledWith(
        "org-1",
        "flare-1",
        FLARE_STATUS_QUARANTINED,
      );
    });

    it("returns null and makes no update when the flare is gone", async () => {
      const { service, repo } = build();
      repo.findArchive.mockResolvedValue(null as never);

      const status = await service.scanOne("org-1", "missing");

      expect(status).toBeNull();
      expect(repo.updateStatus).not.toHaveBeenCalled();
    });
  });

  describe("scanPending", () => {
    it("tallies scanned vs quarantined across the pending batch", async () => {
      const { service, repo } = build();
      repo.findPendingScan.mockResolvedValue([
        { id: "a", organizationId: "org-1" },
        { id: "b", organizationId: "org-1" },
        { id: "c", organizationId: "org-2" },
      ] as never);
      repo.findArchive.mockImplementation((async (_org: string, id: string) => {
        if (id === "b") {
          return archiveRecord({ sha256: "0".repeat(64) });
        }
        if (id === "c") {
          return null;
        }
        return archiveRecord();
      }) as never);

      const res = await service.scanPending(10);

      expect(repo.findPendingScan).toHaveBeenCalledWith(10);
      expect(res).toEqual({ scanned: 1, quarantined: 1 });
    });

    it("defaults the batch limit when none is passed", async () => {
      const { service, repo } = build();
      repo.findPendingScan.mockResolvedValue([] as never);

      const res = await service.scanPending();

      expect(repo.findPendingScan).toHaveBeenCalledWith(50);
      expect(res).toEqual({ scanned: 0, quarantined: 0 });
    });
  });
});
