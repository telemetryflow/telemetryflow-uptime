import { FlareIngestController } from "../FlareIngest.controller";
import {
  FlareIngestResult,
  FlareIngestService,
  UploadedFlareFile,
} from "../../../application/services/FlareIngestService";
import { IngestionAuthenticatedRequest } from "@/modules/api-keys/guards/IngestionAuth.guard";
import { UploadFlareRequestDto } from "../../../application/dto";

function makeReq(): IngestionAuthenticatedRequest {
  return {
    apiKey: {
      id: "key-1",
      organizationId: "org-1",
      permissions: [],
      scopes: [],
    },
  } as unknown as IngestionAuthenticatedRequest;
}

function makeFile(): UploadedFlareFile {
  return {
    buffer: Buffer.from([0x50, 0x4b, 0x03, 0x04]),
    originalname: "flare.zip",
    mimetype: "application/zip",
    size: 4,
    fieldname: "flare",
  };
}

const result: FlareIngestResult = {
  id: "f1",
  created: true,
  incidentRef: "INC-1",
  incidentId: null,
  sizeBytes: 4,
  sha256: "a".repeat(64),
  hostname: "host",
  status: "received",
  createdAt: new Date("2026-12-05T10:15:03.221Z"),
};

describe("FlareIngestController", () => {
  it("resolves org + key from the ingestion key, not the body, and maps the response", async () => {
    const ingest = { ingest: jest.fn().mockResolvedValue(result) };
    const controller = new FlareIngestController(
      ingest as unknown as FlareIngestService,
    );
    const dto: UploadFlareRequestDto = {
      sha256: "a".repeat(64),
      hostname: "host",
      incident: "INC-1",
    };

    const res = await controller.upload(makeReq(), makeFile(), dto);

    expect(ingest.ingest).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: "org-1",
        agentKeyId: "key-1",
        sha256: "a".repeat(64),
        hostname: "host",
        incident: "INC-1",
      }),
    );
    expect(res.data).toMatchObject({
      reference_id: "f1",
      id: "f1",
      incident_ref: "INC-1",
      incident_id: null,
      bytes: 4,
      status: "received",
      received_at: "2026-12-05T10:15:03.221Z",
      deduplicated: false,
    });
  });

  it("marks a de-duplicated upload", async () => {
    const ingest = {
      ingest: jest.fn().mockResolvedValue({ ...result, created: false }),
    };
    const controller = new FlareIngestController(
      ingest as unknown as FlareIngestService,
    );
    const res = await controller.upload(makeReq(), makeFile(), {
      sha256: "a".repeat(64),
      hostname: "host",
    });
    expect(res.data.deduplicated).toBe(true);
  });

  it("passes incident as null when the field is absent", async () => {
    const ingest = { ingest: jest.fn().mockResolvedValue(result) };
    const controller = new FlareIngestController(
      ingest as unknown as FlareIngestService,
    );
    await controller.upload(makeReq(), makeFile(), {
      sha256: "a".repeat(64),
      hostname: "host",
    });
    expect(ingest.ingest).toHaveBeenCalledWith(
      expect.objectContaining({ incident: null }),
    );
  });
});
