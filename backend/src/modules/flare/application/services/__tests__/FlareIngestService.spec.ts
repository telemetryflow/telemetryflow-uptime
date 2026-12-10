import {
  BadRequestException,
  HttpException,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createHash } from "crypto";
import {
  FlareIngestService,
  UploadedFlareFile,
} from "../FlareIngestService";
import {
  FlareMetadata,
  IFlareRepository,
} from "../../../domain/repositories/IFlareRepository";
import { IIncidentLookupPort } from "../../../domain/ports/IIncidentLookupPort";
import { MAX_FLARE_BYTES } from "../../../domain/constants";

const ZIP = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x08]);
const ZIP_SHA = createHash("sha256").update(ZIP).digest("hex");

function makeFile(
  buffer: Buffer,
  originalname = "tfo-agent-flare-host-ts.zip",
): UploadedFlareFile {
  return {
    buffer,
    originalname,
    mimetype: "application/zip",
    size: buffer.length,
    fieldname: "flare",
  };
}

function meta(over: Partial<FlareMetadata> = {}): FlareMetadata {
  return {
    id: "flare-1",
    organizationId: "org-1",
    incidentRef: null,
    incidentId: null,
    filename: "tfo-agent-flare-host-ts.zip",
    sizeBytes: ZIP.length,
    sha256: ZIP_SHA,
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
    countByOrganization: jest.fn().mockResolvedValue(0),
    sumBytesByOrganization: jest.fn().mockResolvedValue(0),
    softDeleteOlderThan: jest.fn().mockResolvedValue(0),
    findPendingScan: jest.fn().mockResolvedValue([]),
    updateStatus: jest.fn().mockResolvedValue(true),
  } as unknown as jest.Mocked<IFlareRepository>;
  const incidentLookup = {
    findOpenIncidentId: jest.fn().mockResolvedValue(null),
  } as jest.Mocked<IIncidentLookupPort>;
  const config = {
    get: jest.fn().mockReturnValue(undefined),
  } as unknown as ConfigService;
  const service = new FlareIngestService(repo, incidentLookup, config);
  return { service, repo, incidentLookup, config };
}

const baseInput = {
  organizationId: "org-1",
  agentKeyId: "key-1",
  hostname: "host",
  incident: null as string | null,
};

describe("FlareIngestService", () => {
  it("stores a valid flare and returns created=true", async () => {
    const { service, repo } = build();
    repo.findByChecksum.mockResolvedValue(null);
    repo.create.mockImplementation(async (input) =>
      meta({
        id: "new-1",
        incidentRef: input.incidentRef,
        sha256: input.sha256,
        sizeBytes: input.sizeBytes,
      }),
    );

    const res = await service.ingest({
      ...baseInput,
      file: makeFile(ZIP),
      sha256: ZIP_SHA,
      incident: "  INC-1  ",
    });

    expect(res.created).toBe(true);
    expect(res.id).toBe("new-1");
    expect(res.incidentRef).toBe("INC-1"); // trimmed
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: "org-1",
        agentKeyId: "key-1",
        sha256: ZIP_SHA,
        incidentRef: "INC-1",
        incidentId: null,
        storageBackend: "db",
      }),
    );
  });

  it("normalizes an empty incident tag to null", async () => {
    const { service, repo } = build();
    repo.findByChecksum.mockResolvedValue(null);
    repo.create.mockImplementation(async (input) =>
      meta({ incidentRef: input.incidentRef }),
    );
    const res = await service.ingest({
      ...baseInput,
      file: makeFile(ZIP),
      sha256: ZIP_SHA,
      incident: "   ",
    });
    expect(res.incidentRef).toBeNull();
  });

  it("rejects a missing file", async () => {
    const { service, repo } = build();
    await expect(
      service.ingest({ ...baseInput, file: undefined, sha256: ZIP_SHA }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it("rejects an empty buffer", async () => {
    const { service } = build();
    await expect(
      service.ingest({
        ...baseInput,
        file: makeFile(Buffer.alloc(0)),
        sha256: ZIP_SHA,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("rejects an archive over the size cap", async () => {
    const { service } = build();
    const big = Buffer.allocUnsafe(MAX_FLARE_BYTES + 1);
    await expect(
      service.ingest({ ...baseInput, file: makeFile(big), sha256: ZIP_SHA }),
    ).rejects.toBeInstanceOf(PayloadTooLargeException);
  });

  it("rejects a non-zip payload", async () => {
    const { service } = build();
    const notZip = Buffer.from("definitely not a zip");
    await expect(
      service.ingest({
        ...baseInput,
        file: makeFile(notZip),
        sha256: createHash("sha256").update(notZip).digest("hex"),
      }),
    ).rejects.toBeInstanceOf(UnsupportedMediaTypeException);
  });

  it("rejects a checksum mismatch", async () => {
    const { service, repo } = build();
    await expect(
      service.ingest({
        ...baseInput,
        file: makeFile(ZIP),
        sha256: "0".repeat(64),
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repo.create).not.toHaveBeenCalled();
  });

  it("is idempotent — a duplicate upload returns the existing reference", async () => {
    const { service, repo } = build();
    repo.findByChecksum.mockResolvedValue(meta({ id: "existing" }));
    const res = await service.ingest({
      ...baseInput,
      file: makeFile(ZIP),
      sha256: ZIP_SHA,
    });
    expect(res.created).toBe(false);
    expect(res.id).toBe("existing");
    expect(repo.create).not.toHaveBeenCalled();
  });

  it("resolves a lost idempotency race (unique violation) to the existing row", async () => {
    const { service, repo } = build();
    repo.findByChecksum
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(meta({ id: "dup" }));
    repo.create.mockRejectedValue({ code: "23505" });
    const res = await service.ingest({
      ...baseInput,
      file: makeFile(ZIP),
      sha256: ZIP_SHA,
    });
    expect(res.created).toBe(false);
    expect(res.id).toBe("dup");
  });

  it("rethrows a non-unique persistence error", async () => {
    const { service, repo } = build();
    repo.findByChecksum.mockResolvedValue(null);
    repo.create.mockRejectedValue(new Error("db down"));
    await expect(
      service.ingest({ ...baseInput, file: makeFile(ZIP), sha256: ZIP_SHA }),
    ).rejects.toThrow("db down");
  });

  describe("incident auto-link", () => {
    it("links the flare to an open incident when the ref matches", async () => {
      const { service, repo, incidentLookup } = build();
      repo.findByChecksum.mockResolvedValue(null);
      incidentLookup.findOpenIncidentId.mockResolvedValue("inc-99");
      repo.create.mockImplementation(async (input) =>
        meta({ incidentRef: input.incidentRef, incidentId: input.incidentId }),
      );

      const res = await service.ingest({
        ...baseInput,
        file: makeFile(ZIP),
        sha256: ZIP_SHA,
        incident: "INC-1",
      });

      expect(incidentLookup.findOpenIncidentId).toHaveBeenCalledWith(
        "org-1",
        "INC-1",
      );
      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({ incidentId: "inc-99" }),
      );
      expect(res.incidentId).toBe("inc-99");
    });

    it("leaves incidentId null when no open incident matches the ref", async () => {
      const { service, repo, incidentLookup } = build();
      repo.findByChecksum.mockResolvedValue(null);
      incidentLookup.findOpenIncidentId.mockResolvedValue(null);
      repo.create.mockImplementation(async (input) =>
        meta({ incidentId: input.incidentId }),
      );

      const res = await service.ingest({
        ...baseInput,
        file: makeFile(ZIP),
        sha256: ZIP_SHA,
        incident: "INC-404",
      });

      expect(incidentLookup.findOpenIncidentId).toHaveBeenCalledWith(
        "org-1",
        "INC-404",
      );
      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({ incidentId: null }),
      );
      expect(res.incidentId).toBeNull();
    });

    it("does not attempt a lookup when no incident ref is supplied", async () => {
      const { service, repo, incidentLookup } = build();
      repo.findByChecksum.mockResolvedValue(null);
      repo.create.mockImplementation(async (input) =>
        meta({ incidentId: input.incidentId }),
      );

      await service.ingest({
        ...baseInput,
        file: makeFile(ZIP),
        sha256: ZIP_SHA,
        incident: null,
      });

      expect(incidentLookup.findOpenIncidentId).not.toHaveBeenCalled();
      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({ incidentId: null }),
      );
    });
  });

  describe("per-org quota", () => {
    it("rejects a new flare once the per-org count cap is reached", async () => {
      const { service, repo, config } = build();
      repo.findByChecksum.mockResolvedValue(null);
      (config.get as jest.Mock).mockImplementation((key: string) =>
        key === "FLARE_MAX_PER_ORG" ? 2 : undefined,
      );
      repo.countByOrganization.mockResolvedValue(2);

      await expect(
        service.ingest({ ...baseInput, file: makeFile(ZIP), sha256: ZIP_SHA }),
      ).rejects.toBeInstanceOf(HttpException);
      expect(repo.create).not.toHaveBeenCalled();
    });

    it("rejects a new flare when the per-org byte cap would be exceeded", async () => {
      const { service, repo, config } = build();
      repo.findByChecksum.mockResolvedValue(null);
      (config.get as jest.Mock).mockImplementation((key: string) => {
        if (key === "FLARE_MAX_PER_ORG") return 0; // disable count cap
        if (key === "FLARE_MAX_BYTES_PER_ORG") return 4; // ZIP is 8 bytes
        return undefined;
      });
      repo.sumBytesByOrganization.mockResolvedValue(0);

      await expect(
        service.ingest({ ...baseInput, file: makeFile(ZIP), sha256: ZIP_SHA }),
      ).rejects.toBeInstanceOf(HttpException);
      expect(repo.create).not.toHaveBeenCalled();
    });

    it("exempts a duplicate re-upload from the quota check", async () => {
      const { service, repo, config } = build();
      repo.findByChecksum.mockResolvedValue(meta({ id: "existing" }));
      (config.get as jest.Mock).mockImplementation((key: string) =>
        key === "FLARE_MAX_PER_ORG" ? 1 : undefined,
      );

      const res = await service.ingest({
        ...baseInput,
        file: makeFile(ZIP),
        sha256: ZIP_SHA,
      });

      expect(res.id).toBe("existing");
      expect(repo.countByOrganization).not.toHaveBeenCalled();
    });
  });
});
