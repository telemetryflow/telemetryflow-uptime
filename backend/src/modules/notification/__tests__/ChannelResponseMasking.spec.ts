import { GetNotificationChannelHandler } from "../application/handlers/GetNotificationChannel.handler";
import { ListNotificationChannelsHandler } from "../application/handlers/ListNotificationChannels.handler";
import { UpdateNotificationChannelHandler } from "../application/handlers/UpdateNotificationChannel.handler";

const entity = () => ({ id: "c1", organizationId: "a", name: "n", type: "slack", enabled: true, config: { webhookUrl: "https://hooks.slack.com/T/SECRET" } });

describe("ntf channel responses", () => {
  const repo = {
    findById: jest.fn(async () => entity()),
    findByOrganizationId: jest.fn(async () => [entity()]),
    findByType: jest.fn(async () => [entity()]),
    update: jest.fn(),
  };

  it("masks secrets on get and list", async () => {
    const got = await new GetNotificationChannelHandler(repo as never).execute({ id: "c1", organizationId: "a" } as never);
    const list = await new ListNotificationChannelsHandler(repo as never).execute({ organizationId: "a" } as never);
    expect(JSON.stringify([got, list])).not.toContain("SECRET");
  });

  it("keeps the stored secret when the masked config is saved back", async () => {
    const handler = new UpdateNotificationChannelHandler(repo as never);
    const got = await new GetNotificationChannelHandler(repo as never).execute({ id: "c1", organizationId: "a" } as never);
    const out = await handler.execute({ id: "c1", organizationId: "a", config: got.config } as never);
    expect(repo.update).toHaveBeenCalledWith("c1", { config: entity().config });
    expect(JSON.stringify(out)).not.toContain("SECRET");
  });
});
