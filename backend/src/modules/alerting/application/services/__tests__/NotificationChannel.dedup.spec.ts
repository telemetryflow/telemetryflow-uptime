import { NotificationChannelService } from "../NotificationChannel.service";
import type { AlertNotification } from "../../../infrastructure/services";

/**
 * Durable dedupe behaviour of NotificationChannelService.sendAlertNotification:
 * a FIRING alert already sent to a channel within the window is suppressed;
 * a fresh firing is sent + logged; RESOLVE notifications are never deduped;
 * a dedupe-check error fails OPEN (the alert is still sent).
 */
describe("NotificationChannelService — firing dedupe", () => {
  const CHANNEL = { id: "ch-1", name: "Ops Slack", type: "slack", config: {}, errorCount: 0 };

  const firing: AlertNotification = {
    alertInstanceId: "ai-1",
    alertRuleId: "r-1",
    alertRuleName: "High CPU",
    severity: "critical",
    status: "firing",
    title: "High CPU",
    description: "cpu > 90",
    currentValue: 95,
    threshold: 90,
    labels: {},
    annotations: {},
    startsAt: new Date(),
    organizationId: "org-1",
    fingerprint: "r-1:host=a",
  };

  const makeChannelQb = () => ({
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    getMany: jest.fn().mockResolvedValue([CHANNEL]),
  });

  const makeLogQb = (recent: unknown) => ({
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    getOne: jest.fn().mockResolvedValue(recent),
  });

  const build = (recentLog: unknown, logQbThrows = false) => {
    const channelRepo = {
      createQueryBuilder: jest.fn(() => makeChannelQb()),
      update: jest.fn().mockResolvedValue(undefined),
    };
    const logRepo = {
      createQueryBuilder: jest.fn(() =>
        logQbThrows
          ? { where: () => { throw new Error("db down"); } }
          : makeLogQb(recentLog),
      ),
      create: jest.fn((d) => d),
      save: jest.fn().mockResolvedValue(undefined),
    };
    const sender = {
      sendToMultipleChannels: jest
        .fn()
        .mockResolvedValue([{ channelId: "ch-1", success: true }]),
    };
    const service = new NotificationChannelService(
      channelRepo as never,
      logRepo as never,
      sender as never,
    );
    return { service, sender, logRepo };
  };

  it("suppresses a firing alert already sent within the window", async () => {
    const { service, sender, logRepo } = build({ id: "log-old" });
    const res = await service.sendAlertNotification(firing, ["ch-1"]);
    expect(sender.sendToMultipleChannels).not.toHaveBeenCalled();
    expect(logRepo.save).not.toHaveBeenCalled();
    expect(res).toEqual([{ channelId: "ch-1", success: true }]);
  });

  it("sends and records a log when no recent send exists", async () => {
    const { service, sender, logRepo } = build(null);
    const res = await service.sendAlertNotification(firing, ["ch-1"]);
    expect(sender.sendToMultipleChannels).toHaveBeenCalledTimes(1);
    expect(logRepo.save).toHaveBeenCalledTimes(1);
    expect(logRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        fingerprint: "r-1:host=a",
        channel: "Ops Slack",
        status: "sent",
      }),
    );
    expect(res[0]).toEqual({ channelId: "ch-1", success: true, error: undefined });
  });

  it("does NOT dedupe resolve notifications", async () => {
    const { service, sender, logRepo } = build({ id: "log-old" });
    const resolved = { ...firing, status: "resolved" as const };
    await service.sendAlertNotification(resolved, ["ch-1"]);
    expect(sender.sendToMultipleChannels).toHaveBeenCalledTimes(1);
    // resolve sends are not logged for dedupe
    expect(logRepo.save).not.toHaveBeenCalled();
  });

  it("fails OPEN — a dedupe-check error still sends the alert", async () => {
    const { service, sender } = build(null, /* logQbThrows */ true);
    await service.sendAlertNotification(firing, ["ch-1"]);
    expect(sender.sendToMultipleChannels).toHaveBeenCalledTimes(1);
  });
});
