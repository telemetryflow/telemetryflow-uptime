import { LlmAiSummaryAdapter } from "../LlmAiSummaryAdapter";
import { StubAiSummaryAdapter } from "../StubAiSummaryAdapter";
import { LLMProviderRepository } from "@/modules/llm/infrastructure/repositories/LLMProvider.repository";
import { LLMEncryptionService } from "@/modules/llm/application/services/EncryptionService";
import { LLMAdapterFactory } from "@/modules/llm/infrastructure/providers/LLMAdapterFactory";

const fakeProvider = () =>
  ({
    getEncryptedApiKey: () => ({ getValue: () => "enc-key" }),
    getProviderType: () => ({ toString: () => "openai" }),
    getBaseUrl: () => undefined,
    getModelId: () => "gpt-4o-mini",
  }) as unknown as Awaited<
    ReturnType<LLMProviderRepository["findDefaultByOrganization"]>
  >;

function build(opts: {
  provider?: ReturnType<typeof fakeProvider> | null;
  chat?: jest.Mock;
  decrypt?: jest.Mock;
}) {
  const findDefaultByOrganization = jest
    .fn()
    .mockResolvedValue(opts.provider ?? null);
  const providers = {
    findDefaultByOrganization,
  } as unknown as LLMProviderRepository;

  const decrypt = opts.decrypt ?? jest.fn(() => "plaintext-key");
  const encryption = { decrypt } as unknown as LLMEncryptionService;

  const chat =
    opts.chat ??
    jest.fn().mockResolvedValue({ content: "LLM root-cause summary." });
  const getAdapter = jest.fn(() => ({ chat }));
  const factory = { getAdapter } as unknown as LLMAdapterFactory;

  const fallback = new StubAiSummaryAdapter();
  const adapter = new LlmAiSummaryAdapter(
    providers,
    encryption,
    factory,
    fallback,
  );
  return { adapter, findDefaultByOrganization, decrypt, chat, getAdapter };
}

const ctx = { tenantId: "org-1" };
const prompt = "## RCA\n- Exception: TypeError\n- Culprit: f";

describe("LlmAiSummaryAdapter", () => {
  it("falls back to the offline stub when no provider is configured", async () => {
    const { adapter, chat } = build({ provider: null });
    const out = await adapter.complete(prompt, ctx);
    expect(chat).not.toHaveBeenCalled();
    expect(out).toContain("generated offline by the stub assistant");
  });

  it("resolves the org provider, decrypts the key, and returns LLM content", async () => {
    const { adapter, decrypt, getAdapter, chat } = build({
      provider: fakeProvider(),
    });
    const out = await adapter.complete(prompt, ctx);
    expect(decrypt).toHaveBeenCalledWith("enc-key");
    expect(getAdapter).toHaveBeenCalledWith("openai", undefined);
    expect(chat).toHaveBeenCalledWith(
      "plaintext-key",
      expect.objectContaining({ model: "gpt-4o-mini" }),
    );
    expect(out).toBe("LLM root-cause summary.");
  });

  it("falls back to the stub when the chat call throws", async () => {
    const { adapter } = build({
      provider: fakeProvider(),
      chat: jest.fn().mockRejectedValue(new Error("401 unauthorized")),
    });
    const out = await adapter.complete(prompt, ctx);
    expect(out).toContain("generated offline by the stub assistant");
  });

  it("falls back to the stub when the model returns empty content", async () => {
    const { adapter } = build({
      provider: fakeProvider(),
      chat: jest.fn().mockResolvedValue({ content: "   " }),
    });
    const out = await adapter.complete(prompt, ctx);
    expect(out).toContain("generated offline by the stub assistant");
  });

  it("falls back to the stub when decrypt throws", async () => {
    const { adapter, chat } = build({
      provider: fakeProvider(),
      decrypt: jest.fn(() => {
        throw new Error("bad ciphertext");
      }),
    });
    const out = await adapter.complete(prompt, ctx);
    expect(chat).not.toHaveBeenCalled();
    expect(out).toContain("generated offline by the stub assistant");
  });
});
