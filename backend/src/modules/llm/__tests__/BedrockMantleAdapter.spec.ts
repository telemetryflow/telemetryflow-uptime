import { BedrockMantleAdapter } from "../infrastructure/providers/BedrockMantleAdapter";

// jest.mock is hoisted above imports — everything it uses must be defined inline
const mockModelsList = jest.fn();

jest.mock("openai", () => {
  class AuthenticationError extends Error {
    status = 401;
    constructor(message: string) {
      super(message);
      this.name = "AuthenticationError";
    }
  }

  const MockFn: any = jest
    .fn()
    .mockImplementation((_opts: Record<string, string>) => ({
      models: { list: mockModelsList },
      chat: {
        completions: {
          create: jest.fn().mockResolvedValue({
            choices: [{ message: { content: "hi" }, finish_reason: "stop" }],
            model: "anthropic.claude-opus-4-1",
            usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
          }),
        },
      },
    }));
  MockFn.AuthenticationError = AuthenticationError;
  return { __esModule: true, default: MockFn };
});

const MockAuthError = jest.requireMock("openai").default
  .AuthenticationError as typeof Error;

describe("BedrockMantleAdapter", () => {
  let adapter: BedrockMantleAdapter;
  let MockOpenAI: jest.Mock;

  beforeEach(() => {
    delete process.env.BEDROCK_MANTLE_REGION;
    adapter = new BedrockMantleAdapter();
    MockOpenAI = jest.requireMock("openai").default;
    MockOpenAI.mockClear();
    mockModelsList.mockReset().mockResolvedValue({ data: [] });
  });

  describe("providerType", () => {
    it("should identify as bedrock-mantle", () => {
      expect(adapter.providerType).toBe("bedrock-mantle");
    });
  });

  describe("default base URL", () => {
    it("should default to the us-east-1 Mantle endpoint", () => {
      expect(BedrockMantleAdapter.getDefaultBaseUrl()).toBe(
        "https://bedrock-mantle.us-east-1.api.aws/v1",
      );
    });

    it("should honor BEDROCK_MANTLE_REGION", () => {
      process.env.BEDROCK_MANTLE_REGION = "eu-west-1";
      expect(BedrockMantleAdapter.getDefaultBaseUrl()).toBe(
        "https://bedrock-mantle.eu-west-1.api.aws/v1",
      );
    });

    it("should send requests to the region default endpoint by default", async () => {
      await adapter.validateApiKey("bedr-test");
      expect(MockOpenAI).toHaveBeenCalledWith({
        apiKey: "bedr-test",
        baseURL: "https://bedrock-mantle.us-east-1.api.aws/v1",
      });
    });
  });

  describe("validateApiKey", () => {
    it("should return true when models.list succeeds", async () => {
      const result = await adapter.validateApiKey("valid-key");
      expect(result).toBe(true);
    });

    it("should return false on 401 authentication error", async () => {
      mockModelsList.mockRejectedValueOnce(new MockAuthError("Invalid API key"));
      const result = await adapter.validateApiKey("bad-key");
      expect(result).toBe(false);
    });

    it("should return true on rate limit / network error (cannot confirm invalid)", async () => {
      mockModelsList.mockRejectedValueOnce(new Error("Rate limit"));
      const result = await adapter.validateApiKey("rate-limited-key");
      expect(result).toBe(true);
    });
  });

  describe("setBaseUrl", () => {
    it("should route to an explicit base URL when provided", async () => {
      adapter.setBaseUrl("https://bedrock-mantle.ap-southeast-1.api.aws/v1");
      await adapter.validateApiKey("bedr-key");
      expect(MockOpenAI).toHaveBeenCalledWith({
        apiKey: "bedr-key",
        baseURL: "https://bedrock-mantle.ap-southeast-1.api.aws/v1",
      });
    });
  });
});
