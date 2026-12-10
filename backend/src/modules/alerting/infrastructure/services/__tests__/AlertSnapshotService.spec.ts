import * as os from "os";
import * as path from "path";
import * as fs from "fs/promises";
import { ConfigService } from "@nestjs/config";
import { AlertSnapshotService } from "../AlertSnapshotService";

function makeService(storageRoot: string, baseUrl: string) {
  const config = new ConfigService({
    ALERT_SNAPSHOT_STORAGE_PATH: storageRoot,
    ALERT_SNAPSHOT_BASE_URL: baseUrl,
    ALERT_SNAPSHOT_RETENTION_DAYS: "30",
  });
  return new AlertSnapshotService(config);
}

describe("AlertSnapshotService", () => {
  let tmpDir: string;
  let service: AlertSnapshotService;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "tfo-snap-"));
    service = makeService(tmpDir, "https://cdn.example.com");
  });

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  const input = {
    title: "[CRITICAL] High CPU",
    severity: "critical",
    priority: "P1",
    caption: "saturation",
    currentValue: 95,
    threshold: 80,
    unit: "%",
    series: [40, 55, 70, 88, 95],
  };
  const ref = { organizationId: "org-1", alertInstanceId: "inst-1" };

  describe("generate()", () => {
    it("should write an SVG file to disk and return a URL + metadata", async () => {
      const result = await service.generate(input, ref);
      expect(result.status).toBe("present");
      expect(result.url).toBe(
        "https://cdn.example.com/api/v2/alert-instances/inst-1/snapshot",
      );
      expect(result.relativePath).toBe("org-1/inst-1.svg");
      expect(result.generatedAt).toBeInstanceOf(Date);
      expect(result.svg).toContain("<svg");

      const onDisk = await fs.readFile(result.absolutePath, "utf8");
      expect(onDisk).toContain("<svg");
      expect(onDisk).toContain("High CPU");
    });

    it("should be idempotent — regenerate overwrites the same file", async () => {
      const first = await service.generate(input, ref);
      const updated = { ...input, title: "[CRITICAL] Disk Full", currentValue: 99 };
      const second = await service.regenerate(updated, ref);
      expect(second.absolutePath).toBe(first.absolutePath);
      const onDisk = await fs.readFile(second.absolutePath, "utf8");
      expect(onDisk).toContain("Disk Full");
      expect(onDisk).not.toContain("High CPU");
    });

    it("should create nested org directories as needed", async () => {
      const ref2 = { organizationId: "org-nested/sub", alertInstanceId: "inst-2" };
      const result = await service.generate(input, ref2);
      expect(result.relativePath).toBe("org-nested/sub/inst-2.svg");
      const stat = await fs.stat(result.absolutePath);
      expect(stat.isFile()).toBe(true);
    });
  });

  describe("readContent()", () => {
    it("should return the SVG content + svg content-type after generate", async () => {
      await service.generate(input, ref);
      const content = await service.readContent(ref);
      expect(content).not.toBeNull();
      expect(content?.contentType).toBe("image/svg+xml");
      expect(content?.svg).toContain("<svg");
    });

    it("should return null when the artifact does not exist", async () => {
      const content = await service.readContent(ref);
      expect(content).toBeNull();
    });
  });

  describe("exists()", () => {
    it("should report true after generate and false before", async () => {
      expect(await service.exists(ref)).toBe(false);
      await service.generate(input, ref);
      expect(await service.exists(ref)).toBe(true);
    });
  });

  describe("remove()", () => {
    it("should delete the artifact", async () => {
      await service.generate(input, ref);
      expect(await service.exists(ref)).toBe(true);
      await service.remove(ref);
      expect(await service.exists(ref)).toBe(false);
    });

    it("should be a no-op when the artifact is already gone", async () => {
      await expect(service.remove(ref)).resolves.not.toThrow();
    });
  });

  describe("getRetentionDays()", () => {
    it("should reflect the configured retention", () => {
      expect(service.getRetentionDays()).toBe(30);
    });
  });
});
