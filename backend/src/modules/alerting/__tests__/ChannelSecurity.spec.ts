import { NotificationChannelService } from "../application/services/NotificationChannel.service";
import { maskChannelConfig, restoreMaskedConfig } from "../application/utils/channel-config-secrets";

const secretConfig = {
  telegram: { botToken: "123:SECRET", chatId: "42" },
  pagerduty: { integrationKey: "pd-SECRET" },
  webhook: { url: "https://hooks.example.com/T/SECRET", headers: { Authorization: "Bearer SECRET" }, basicAuth: { username: "u", password: "SECRET" } },
  opsgenie: { apiKey: "SECRET" },
  unknownField: "SECRET",
};

describe("notification channel secrets", () => {
  it("masks every value that is not known to be harmless", () => {
    const masked = maskChannelConfig(secretConfig);
    expect(JSON.stringify(masked)).not.toContain("SECRET");
    expect((masked.telegram as { chatId: string }).chatId).toBe("42");
    expect(secretConfig.pagerduty.integrationKey).toBe("pd-SECRET");
  });

  it("restores the stored value when the mask is sent back", () => {
    expect(restoreMaskedConfig(maskChannelConfig(secretConfig), secretConfig)).toEqual(secretConfig);
  });

  it("refuses to carry hidden secrets to a new destination", () => {
    const edited = maskChannelConfig(secretConfig) as { webhook: { url: string } };
    edited.webhook.url = "https://attacker.example.org/x";
    expect(() => restoreMaskedConfig(edited, secretConfig)).toThrow();
  });

  const stored = () => ({ id: "c1", organizationId: "a", name: "n", type: "pagerduty", enabled: true, config: { integrationKey: "pd-SECRET" } });
  const make = () => {
    const where: unknown[] = [];
    const qb = { where: jest.fn((...a) => (where.push(a), qb)), andWhere: jest.fn((...a) => (where.push(a), qb)), getMany: jest.fn().mockResolvedValue([]) };
    const repo = { findOne: jest.fn().mockImplementation(async () => stored()), save: jest.fn(async (e) => e), createQueryBuilder: jest.fn(() => qb) };
    return { repo, where, service: new NotificationChannelService(repo as never, {} as never, {} as never) };
  };

  it("never persists masked values on enable/disable", async () => {
    const { repo, service } = make();
    const response = await service.disable("c1", "a");
    expect(repo.save.mock.calls[0][0].config).toEqual({ integrationKey: "pd-SECRET" });
    expect(JSON.stringify(response.config)).not.toContain("SECRET");
  });

  it("dispatches only to channels of the notification's organization", async () => {
    const { where, service } = make();
    await service.sendAlertNotification({ organizationId: "a" } as never, ["other-org-channel"]);
    await service.sendReportNotification({ organizationId: "a" } as never, ["other-org-channel"]);
    expect(where.filter((w) => JSON.stringify(w).includes('"organizationId":"a"'))).toHaveLength(2);
  });

  it("sends nothing when the organization is unknown", async () => {
    const { repo, service } = make();
    await expect(service.sendAlertNotification({} as never, ["c1"])).resolves.toEqual([]);
    await expect(service.getChannelsByGroup("c1", "")).resolves.toEqual([]);
    expect(repo.createQueryBuilder).not.toHaveBeenCalled();
    expect(repo.findOne).not.toHaveBeenCalled();
  });
});
