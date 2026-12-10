import { NotFoundException } from "@nestjs/common";
import { FlareQueryService } from "../FlareQueryService";
import {
  FlareArchive,
  FlareMetadata,
  IFlareRepository,
} from "../../../domain/repositories/IFlareRepository";

function meta(over: Partial<FlareMetadata> = {}): FlareMetadata {
  return {
    id: "flare-1",
    organizationId: "org-1",
    incidentRef: null,
    incidentId: null,
    filename: "flare.zip",
    sizeBytes: 10,
    sha256: "a".repeat(64),
    hostname: "host",
    agentKeyId: "key-1",
    storageBackend: "db",
    status: "received",
    createdAt: new Date("2026-12-05T00:00:00.000Z"),
    ...over,
  };
}

function build() {
  const repo = {
    create: jest.fn(),
    findByChecksum: jest.fn(),
    findById: jest.fn(),
    findArchive: jest.fn(),
    findByOrganization: jest.fn(),
  } as unknown as jest.Mocked<IFlareRepository>;
  const service = new FlareQueryService(repo);
  return { service, repo };
}

describe("FlareQueryService", () => {
  describe("list", () => {
    it("returns the page with defaults applied", async () => {
      const { service, repo } = build();
      repo.findByOrganization.mockResolvedValue({
        items: [meta()],
        total: 1,
      });
      const res = await service.list("org-1");
      expect(res).toEqual({
        items: [meta()],
        total: 1,
        page: 1,
        pageSize: 50,
      });
      expect(repo.findByOrganization).toHaveBeenCalledWith("org-1", {
        page: 1,
        pageSize: 50,
        incidentRef: undefined,
      });
    });

    it("passes through explicit paging + incident filter", async () => {
      const { service, repo } = build();
      repo.findByOrganization.mockResolvedValue({ items: [], total: 0 });
      const res = await service.list("org-1", {
        page: 3,
        pageSize: 20,
        incidentRef: "INC-9",
      });
      expect(res.page).toBe(3);
      expect(res.pageSize).toBe(20);
      expect(repo.findByOrganization).toHaveBeenCalledWith("org-1", {
        page: 3,
        pageSize: 20,
        incidentRef: "INC-9",
      });
    });

    it("clamps non-positive paging to defaults", async () => {
      const { service, repo } = build();
      repo.findByOrganization.mockResolvedValue({ items: [], total: 0 });
      const res = await service.list("org-1", { page: 0, pageSize: -5 });
      expect(res.page).toBe(1);
      expect(res.pageSize).toBe(50);
    });
  });

  describe("getById", () => {
    it("returns metadata when found", async () => {
      const { service, repo } = build();
      repo.findById.mockResolvedValue(meta());
      await expect(service.getById("org-1", "flare-1")).resolves.toEqual(meta());
      expect(repo.findById).toHaveBeenCalledWith("org-1", "flare-1");
    });

    it("throws NotFound when missing (or another org's flare)", async () => {
      const { service, repo } = build();
      repo.findById.mockResolvedValue(null);
      await expect(service.getById("org-1", "nope")).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe("getArchive", () => {
    it("returns the archive when found", async () => {
      const { service, repo } = build();
      const archive: FlareArchive = {
        filename: "flare.zip",
        sizeBytes: 3,
        sha256: "a".repeat(64),
        archive: Buffer.from([1, 2, 3]),
      };
      repo.findArchive.mockResolvedValue(archive);
      await expect(service.getArchive("org-1", "flare-1")).resolves.toBe(
        archive,
      );
      expect(repo.findArchive).toHaveBeenCalledWith("org-1", "flare-1");
    });

    it("throws NotFound when missing", async () => {
      const { service, repo } = build();
      repo.findArchive.mockResolvedValue(null);
      await expect(service.getArchive("org-1", "nope")).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
