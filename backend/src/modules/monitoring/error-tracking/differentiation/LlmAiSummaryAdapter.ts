import { Injectable, Logger } from "@nestjs/common";
import { AiSummaryContext, IAiSummaryPort } from "./IAiSummaryPort";
import { StubAiSummaryAdapter } from "./StubAiSummaryAdapter";
import { LLMProviderRepository } from "@/modules/llm/infrastructure/repositories/LLMProvider.repository";
import { LLMEncryptionService } from "@/modules/llm/application/services/EncryptionService";
import { LLMAdapterFactory } from "@/modules/llm/infrastructure/providers/LLMAdapterFactory";

const SYSTEM_PROMPT =
  "You are a senior SRE assistant. Given a structured error report (exception, " +
  "culprit, in-app stack, suspect commits), write a concise root-cause summary " +
  "in 3-5 short sentences: the most likely cause, the specific frame/line to " +
  "look at, and one concrete next step. Be specific and do not invent details " +
  "that are not in the report.";

const MAX_TOKENS = 500;
const TEMPERATURE = 0.2;

/**
 * LlmAiSummaryAdapter (spec §14.4) — the real AI root-cause summary binding.
 *
 * Resolves the org's DEFAULT BYO-LLM provider, decrypts its key, and runs the
 * RCA prompt through the matching LLM adapter. It is tenant-aware via
 * {@link AiSummaryContext}. It DEGRADES GRACEFULLY: when no provider is
 * configured for the org, or the decrypt/chat call fails, or the model returns
 * empty content, it falls back to the deterministic offline StubAiSummaryAdapter
 * — so Error Tracking always returns a usable summary and never surfaces a
 * provider error to the user.
 *
 * RUNTIME-VERIFY: the provider-resolve → decrypt → chat path compiles + is
 * unit-tested with fakes, but has not been run against a live LLM provider this
 * session (no configured key). The fallback path is fully offline.
 */
@Injectable()
export class LlmAiSummaryAdapter implements IAiSummaryPort {
  private readonly logger = new Logger(LlmAiSummaryAdapter.name);

  constructor(
    private readonly providers: LLMProviderRepository,
    private readonly encryption: LLMEncryptionService,
    private readonly factory: LLMAdapterFactory,
    private readonly fallback: StubAiSummaryAdapter,
  ) {}

  async complete(prompt: string, context: AiSummaryContext): Promise<string> {
    try {
      const provider = await this.providers.findDefaultByOrganization(
        context.tenantId,
      );
      if (!provider) {
        return this.fallback.complete(prompt, context);
      }

      const apiKey = this.encryption.decrypt(
        provider.getEncryptedApiKey().getValue(),
      );
      const adapter = this.factory.getAdapter(
        provider.getProviderType().toString(),
        provider.getBaseUrl(),
      );

      const result = await adapter.chat(apiKey, {
        model: provider.getModelId(),
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: prompt },
        ],
        temperature: TEMPERATURE,
        maxTokens: MAX_TOKENS,
      });

      const content = result?.content?.trim();
      if (content && content.length > 0) {
        return content;
      }
      this.logger.warn(
        `LLM returned empty summary for tenant ${context.tenantId} — using offline fallback`,
      );
      return this.fallback.complete(prompt, context);
    } catch (err) {
      this.logger.warn(
        `LLM summary failed for tenant ${context.tenantId}: ${(err as Error).message} — using offline fallback`,
      );
      return this.fallback.complete(prompt, context);
    }
  }
}
