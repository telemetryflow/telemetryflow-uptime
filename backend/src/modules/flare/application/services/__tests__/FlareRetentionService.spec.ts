import { ConfigService } from "@nestjs/config";
import { FlareRetentionService } from "../FlareRetentionService";
import { IFlareRepository } from "../../../domain/repositories/IFlareRepository";

const NOW = new Date("2026-12-05T00:00:00.000Z");
const DAY_MS = 24 * 60 * 60 * 1000;

function build(configValue: unknown) {
  const repo = {
    softDeleteOlderThan: jest.fn().mockResolvedValue(0),
  } as unknown as jest.Mocked<IFlareRepository>;
  const config = {
    get: jest.fn().mockReturnValue(configValue),
  } as unknown as ConfigService;
  const service = new FlareRetentionService(repo, config);
  return { service, repo, config };
}

describe("FlareRetentionService", () => {
  it("defaults the retention window to 30 days when unset", () => {
    const { service } = build(undefined);
    expect(service.retentionDays()).toBe(30);
  });

  it("reads the configured window and coerces a string value", () => {
    const { service } = build("7");
    expect(service.retentionDays()).toBe(7);
  });

  it("soft-deletes flares older than the cutoff", async () => {
    const { service, repo } = build("30");
    repo.softDeleteOlderThan.mockResolvedValue(4);

    const res = await service.enforce(NOW);

    expect(repo.softDeleteOlderThan).toHaveBeenCalledTimes(1);
    const cutoff = repo.softDeleteOlderThan.mock.calls[0][0] as Date;
    expect(cutoff.getTime()).toBe(NOW.getTime() - 30 * DAY_MS);
    expect(res).toEqual({ deleted: 4, retentionDays: 30 });
  });

  it("is a no-op when retention is disabled (window <= 0)", async () => {
    const { service, repo } = build("0");

    const res = await service.enforce(NOW);

    expect(repo.softDeleteOlderThan).not.toHaveBeenCalled();
    expect(res).toEqual({ deleted: 0, retentionDays: 0 });
  });
});
