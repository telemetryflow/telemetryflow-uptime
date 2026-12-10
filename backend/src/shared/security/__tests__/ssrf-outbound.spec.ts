import { Logger } from "@nestjs/common";
import * as nodemailer from "nodemailer";

import { NotificationChannelService } from "@/modules/alerting/application/services/NotificationChannel.service";
import { NotificationSender } from "@/modules/alerting/infrastructure/services/NotificationSender";
import { AwsCostAdapter } from "@/modules/ai-intelligence/cost-optimization/infrastructure/adapters/AwsCostAdapter";
import { HuaweiCostAdapter } from "@/modules/ai-intelligence/cost-optimization/infrastructure/adapters/HuaweiCostAdapter";
import { SendNotificationHandler } from "@/modules/notification/application/handlers/SendNotification.handler";
import { assertPublicHost } from "@/shared/ssrf-guard";

jest.mock("nodemailer", () => ({ createTransport: jest.fn() }));

const INTERNAL = "http://169.254.169.254/latest/meta-data";
/** Node's URL parser accepts these, an `^https?://` prefix check does not. */
const DISGUISED = [
  "http:/169.254.169.254/latest/meta-data",
  "http:127.0.0.1",
  "http:\\\\10.0.0.1",
];
const PUBLIC = "http://93.184.216.34/hook";

const report = {
  reportName: "r",
  schedule: "daily",
  status: "completed",
  periodStart: new Date(),
  periodEnd: new Date(),
  periodRange: "today",
  sections: [],
  reportUrl: PUBLIC,
};

let fetchMock: jest.SpyInstance;

beforeEach(() => {
  fetchMock = jest
    .spyOn(global, "fetch")
    .mockResolvedValue({ ok: true, status: 200 } as Response);
});

afterEach(() => {
  fetchMock.mockRestore();
  delete process.env.SMTP_ALLOWED_INTERNAL_HOSTS;
});

function webhookHandler(webhookUrl: unknown) {
  const logs: Array<{ status: string }> = [];
  const handler = new SendNotificationHandler(
    {
      findById: async () => ({
        organizationId: "org",
        enabled: true,
        type: "webhook",
        name: "c",
        config: { webhookUrl },
      }),
    } as never,
    { create: async (log: { status: string }) => logs.push(log) } as never,
    {} as never,
  );
  return handler.execute({
    channelId: "c",
    organizationId: "org",
    subject: "s",
    body: "b",
  } as never);
}

describe("SendNotification webhook SSRF", () => {
  it.each([...DISGUISED, [INTERNAL]])("never fetches %p", async (url) => {
    const result = await webhookHandler(url);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.status).toBe("failed");
  });

  it("does not follow redirects", async () => {
    await webhookHandler(PUBLIC);

    expect(fetchMock).toHaveBeenCalledWith(
      PUBLIC,
      expect.objectContaining({ redirect: "manual" }),
    );
  });
});

function sender(): any {
  const instance = Object.create(NotificationSender.prototype);
  instance.logger = new Logger("test");
  instance.appName = "TFO";
  return instance;
}

describe("Report delivery SSRF", () => {
  it.each([
    ["sendReportSlack", { slack: { webhookUrl: INTERNAL } }],
    ["sendReportDiscord", { discord: { webhookUrl: INTERNAL } }],
    ["sendReportMSTeams", { msteams: { webhookUrl: INTERNAL } }],
    ["sendReportWebhook", { webhook: { url: INTERNAL } }],
  ])("%s refuses an internal URL", async (method, config) => {
    const result = await sender()[method](config, report);

    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.success).toBe(false);
  });
});

describe("Custom SMTP host", () => {
  it.each(["127.0.0.1", "10.1.2.3", "localhost", "2130706433", "a@10.0.0.1"])(
    "does not open a connection to %s",
    async (smtpHost) => {
      const result = await sender().sendEmailViaCustomSmtp(
        { smtpHost, recipients: ["a@example.com"] },
        {},
      );

      expect(nodemailer.createTransport).not.toHaveBeenCalled();
      expect(result.success).toBe(false);
    },
  );

  it("allows an internal relay the operator has listed", async () => {
    process.env.SMTP_ALLOWED_INTERNAL_HOSTS = "10.1.2.3, mail.internal";

    await expect(assertPublicHost("10.1.2.3")).resolves.toBeUndefined();
    await expect(assertPublicHost("10.1.2.4")).rejects.toThrow();
  });
});

describe("Channel URL validation at write time", () => {
  it("rejects a URL smuggled in as a non-string", async () => {
    const service = Object.create(NotificationChannelService.prototype);

    await expect(
      service.assertChannelUrlsSafe({ slack: { webhookUrl: [INTERNAL] } }),
    ).rejects.toThrow();
  });
});

describe("Cloud cost adapter region in hostname", () => {
  const hostile = ["x@10.0.0.1/", "evil.example/#", "us-east-1.evil.example", "a b", "../x"];
  const aws = { accessKeyId: "AKIAEXAMPLE", secretAccessKey: "example" };
  const huawei = { accessKey: "example", secretKey: "example", domainId: "d" };
  let fetchSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
    fetchSpy = jest
      .spyOn(global, "fetch")
      .mockImplementation(async () => new Response("{}", { status: 200 }));
  });

  afterEach(() => jest.restoreAllMocks());

  it.each(hostile)("AWS sends nothing for region %p", async (region) => {
    const result = await new AwsCostAdapter().testConnection({ ...aws, region });

    expect(result.success).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it.each(hostile)("Huawei sends nothing for region %p", async (regionId) => {
    const result = await new HuaweiCostAdapter().testConnection({ ...huawei, regionId });

    expect(result.success).toBe(false);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("still calls the provider for a well-formed region", async () => {
    await new AwsCostAdapter().testConnection({ ...aws, region: "ap-southeast-3" });

    expect(String(fetchSpy.mock.calls[0][0])).toBe("https://sts.ap-southeast-3.amazonaws.com/");
  });
});
