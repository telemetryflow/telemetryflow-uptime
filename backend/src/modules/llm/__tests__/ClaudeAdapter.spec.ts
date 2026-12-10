import { ClaudeAdapter } from "../infrastructure/providers/ClaudeAdapter";

jest.mock("@anthropic-ai/sdk", () => {
  class AuthenticationError extends Error {
    status = 401;
    constructor(message: string) {
      super(message);
      this.name = "AuthenticationError";
    }
  }

  return {
    __esModule: true,
    default: jest.fn().mockImplementation(() => ({
      messages: {
        create: jest.fn().mockResolvedValue({
          content: [{ type: "text", text: "ok" }],
          model: "claude-sonnet-4-6",
          usage: { input_tokens: 1, output_tokens: 1 },
          stop_reason: "end_turn",
        }),
        stream: jest.fn().mockReturnValue({
          [Symbol.asyncIterator]: jest.fn(),
        }),
      },
    })),
    AuthenticationError,
  };
});

function getLastCreateCall(): any {
  const MockSDK = jest.requireMock("@anthropic-ai/sdk").default;
  const lastResult = MockSDK.mock.results[MockSDK.mock.results.length - 1];
  return lastResult.value.messages.create;
}

describe("ClaudeAdapter", () => {
  let adapter: ClaudeAdapter;

  beforeEach(() => {
    adapter = new ClaudeAdapter();
  });

  const makeOptions = (
    model: string,
    samplingMode?: "temperature" | "top_p" | "auto",
    temperature?: number,
    topP?: number,
  ) => ({
    model,
    messages: [{ role: "user" as const, content: "hi" }],
    temperature,
    topP,
    samplingMode,
  });

  async function chatAndGetCall(
    opts: ReturnType<typeof makeOptions>,
  ): Promise<Record<string, any>> {
    await adapter.chat("key", opts);
    const createFn = getLastCreateCall();
    return createFn.mock.calls[createFn.mock.calls.length - 1][0];
  }

  describe("thinking-only models (>= 4.7)", () => {
    it.each([
      ["claude-opus-4-7"],
      ["claude-opus-4-7-fast"],
      ["claude-opus-4-8"],
      ["claude-sonnet-5-0"],
    ])("should omit sampling params for %s", async (model) => {
      const call = await chatAndGetCall(makeOptions(model, "auto", 0.7, 0));
      expect(call.temperature).toBeUndefined();
      expect(call.top_p).toBeUndefined();
    });

    it("should omit sampling params for claude-mythos prefix", async () => {
      const call = await chatAndGetCall(makeOptions("claude-mythos-preview"));
      expect(call.temperature).toBeUndefined();
      expect(call.top_p).toBeUndefined();
    });
  });

  describe("non-thinking models (< 4.7) — samplingMode", () => {
    it("auto: prefer temperature", async () => {
      const call = await chatAndGetCall(makeOptions("claude-sonnet-4-6", "auto", 0.7, 0.95));
      expect(call.temperature).toBe(0.7);
      expect(call.top_p).toBeUndefined();
    });

    it("auto: fallback to top_p when temperature undefined", async () => {
      const call = await chatAndGetCall(makeOptions("claude-sonnet-4-6", "auto", undefined, 0.95));
      expect(call.temperature).toBeUndefined();
      expect(call.top_p).toBe(0.95);
    });

    it("temperature: send temperature only", async () => {
      const call = await chatAndGetCall(makeOptions("claude-sonnet-4-6", "temperature", 0.5, 0.95));
      expect(call.temperature).toBe(0.5);
      expect(call.top_p).toBeUndefined();
    });

    it("top_p: send top_p only", async () => {
      const call = await chatAndGetCall(makeOptions("claude-sonnet-4-6", "top_p", 0.7, 0.9));
      expect(call.temperature).toBeUndefined();
      expect(call.top_p).toBe(0.9);
    });

    it("top_p with undefined topP sends nothing", async () => {
      const call = await chatAndGetCall(makeOptions("claude-sonnet-4-6", "top_p", 0.7, undefined));
      expect(call.temperature).toBeUndefined();
      expect(call.top_p).toBeUndefined();
    });

    it("undefined samplingMode defaults to auto", async () => {
      const call = await chatAndGetCall(makeOptions("claude-haiku-4-5", undefined, 0.3, 0.8));
      expect(call.temperature).toBe(0.3);
      expect(call.top_p).toBeUndefined();
    });

    it("no temperature or topP sends no sampling params", async () => {
      const call = await chatAndGetCall(makeOptions("claude-sonnet-4-5-20250929", "auto", undefined, undefined));
      expect(call.temperature).toBeUndefined();
      expect(call.top_p).toBeUndefined();
    });
  });

  describe("isThinkingOnlyModel", () => {
    it.each([
      ["claude-opus-4-7", true],
      ["claude-opus-4-7-fast", true],
      ["claude-opus-4-8", true],
      ["claude-sonnet-4-7", true],
      ["claude-sonnet-5-0", true],
      ["claude-haiku-5-0", true],
      ["claude-mythos-preview", true],
      ["claude-opus-4-6", false],
      ["claude-opus-4-6-fast", false],
      ["claude-opus-4-5", false],
      ["claude-sonnet-4-6", false],
      ["claude-sonnet-4-5-20250929", false],
      ["claude-haiku-4-5", false],
      ["claude-sonnet-4-20250514", false],
    ])("model %s → thinking-only: %s", (model, expected) => {
      const actual = (adapter as any).constructor.isThinkingOnlyModel(model);
      expect(actual).toBe(expected);
    });
  });
});
