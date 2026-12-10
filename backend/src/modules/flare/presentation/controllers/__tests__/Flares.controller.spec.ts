import { ForbiddenException, StreamableFile } from "@nestjs/common";
import { FlaresController } from "../Flares.controller";
import { FlareQueryService } from "../../../application/services/FlareQueryService";
import {
  FlareArchive,
  FlareMetadata,
} from "../../../domain/repositories/IFlareRepository";

function build() {
  const query = {
    list: jest.fn(),
    getById: jest.fn(),
    getArchive: jest.fn(),
  };
  const controller = new FlaresController(
    query as unknown as FlareQueryService,
  );
  return { controller, query };
}

const reqWithOrg = { user: { organizationId: "org-1" } };

function fullMeta(over: Partial<FlareMetadata> = {}): FlareMetadata {
  return {
    id: "f1",
    organizationId: "org-1",
    incidentRef: "INC-9",
    incidentId: null,
    filename: "flare.zip",
    sizeBytes: 1024,
    sha256: "a".repeat(64),
    hostname: "host",
    agentKeyId: "key-secret-uuid",
    storageBackend: "db",
    status: "received",
    createdAt: new Date("2026-12-05T00:00:00.000Z"),
    ...over,
  };
}

describe("FlaresController", () => {
  it("rejects a request without an organization context", async () => {
    const { controller } = build();
    await expect(controller.list({}, {})).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it("lists flares for the caller's org and omits internal fields", async () => {
    const { controller, query } = build();
    query.list.mockResolvedValue({
      items: [fullMeta()],
      total: 1,
      page: 2,
      pageSize: 10,
    });
    const res = (await controller.list(reqWithOrg, {
      page: 2,
      pageSize: 10,
      incidentRef: "INC-9",
    })) as { data: Array<Record<string, unknown>>; meta: unknown };
    expect(query.list).toHaveBeenCalledWith("org-1", {
      page: 2,
      pageSize: 10,
      incidentRef: "INC-9",
    });
    expect(res.meta).toEqual({ total: 1, page: 2, pageSize: 10 });
    expect(res.data).toHaveLength(1);
    const item = res.data[0];
    expect(item).toMatchObject({
      id: "f1",
      incidentRef: "INC-9",
      filename: "flare.zip",
      hostname: "host",
      status: "received",
    });
    // Internal fields must never leak on the read API.
    expect(item).not.toHaveProperty("agentKeyId");
    expect(item).not.toHaveProperty("storageBackend");
    expect(item).not.toHaveProperty("organizationId");
  });

  it("returns a single flare's metadata without internal fields", async () => {
    const { controller, query } = build();
    query.getById.mockResolvedValue(fullMeta());
    const res = (await controller.getById(reqWithOrg, "f1")) as {
      data: Record<string, unknown>;
    };
    expect(query.getById).toHaveBeenCalledWith("org-1", "f1");
    expect(res.data).toMatchObject({ id: "f1", sha256: "a".repeat(64) });
    expect(res.data).not.toHaveProperty("agentKeyId");
    expect(res.data).not.toHaveProperty("storageBackend");
    expect(res.data).not.toHaveProperty("organizationId");
  });

  it("downloads the archive as a zip with a sanitized attachment name", async () => {
    const { controller, query } = build();
    const archive: FlareArchive = {
      filename: "../evil\r\n.zip",
      sizeBytes: 3,
      sha256: "a".repeat(64),
      archive: Buffer.from([1, 2, 3]),
    };
    query.getArchive.mockResolvedValue(archive);

    const res = await controller.download(reqWithOrg, "f1");

    expect(query.getArchive).toHaveBeenCalledWith("org-1", "f1");
    expect(res).toBeInstanceOf(StreamableFile);
    const headers = res.getHeaders();
    expect(headers.type).toBe("application/zip");
    expect(headers.disposition).toContain("evil__.zip");
    // No CR/LF survives into the Content-Disposition header.
    expect(headers.disposition).not.toMatch(/[\r\n]/);
  });
});
