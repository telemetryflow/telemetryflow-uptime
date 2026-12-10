/**
 * OpenAI Adapter
 * OpenAI/ChatGPT LLM provider implementation
 */

import { Injectable } from "@nestjs/common";
import OpenAI, { type ClientOptions } from "openai";
import {
  ILLMAdapter,
  ChatCompletionOptions,
  ChatCompletionResult,
} from "./ILLMAdapter";

@Injectable()
export class OpenAIAdapter implements ILLMAdapter {
  readonly providerType: string = "openai";
  private customBaseUrl?: string;

  setBaseUrl(url: string): this {
    this.customBaseUrl = url;
    return this;
  }

  private createClient(apiKey: string): OpenAI {
    const options: ClientOptions = { apiKey };
    if (this.customBaseUrl) {
      options.baseURL = this.customBaseUrl;
    }
    return new OpenAI(options);
  }

  async validateApiKey(apiKey: string): Promise<boolean> {
    try {
      const client = this.createClient(apiKey);
      await client.models.list();
      return true;
    } catch (error) {
      // 401 = definitively invalid key
      if (error instanceof OpenAI.AuthenticationError) {
        return false;
      }
      // Everything else (403 PermissionDenied, 429 RateLimit, network errors)
      // means the key is valid but some other condition failed
      return true;
    }
  }

  async chat(
    apiKey: string,
    options: ChatCompletionOptions,
  ): Promise<ChatCompletionResult> {
    const startTime = Date.now();
    const client = this.createClient(apiKey);

    const response = await client.chat.completions.create({
      model: options.model,
      messages: options.messages.map((m) => ({
        role: m.role,
        content: m.content,
      })),
      temperature: options.temperature,
      max_tokens: options.maxTokens,
      top_p: options.topP,
      frequency_penalty: options.frequencyPenalty,
      presence_penalty: options.presencePenalty,
      stop: options.stopSequences,
    });

    const latencyMs = Date.now() - startTime;

    return {
      content: response.choices[0]?.message?.content || "",
      model: response.model,
      tokensUsed: {
        prompt: response.usage?.prompt_tokens || 0,
        completion: response.usage?.completion_tokens || 0,
        total: response.usage?.total_tokens || 0,
      },
      finishReason: response.choices[0]?.finish_reason || "stop",
      latencyMs,
    };
  }

  async *chatStream(
    apiKey: string,
    options: ChatCompletionOptions,
  ): AsyncGenerator<string, ChatCompletionResult, unknown> {
    const startTime = Date.now();
    const client = this.createClient(apiKey);

    const stream = await client.chat.completions.create({
      model: options.model,
      messages: options.messages.map((m) => ({
        role: m.role,
        content: m.content,
      })),
      temperature: options.temperature,
      max_tokens: options.maxTokens,
      top_p: options.topP,
      frequency_penalty: options.frequencyPenalty,
      presence_penalty: options.presencePenalty,
      stop: options.stopSequences,
      stream: true,
    });

    let fullContent = "";
    let finishReason = "stop";

    for await (const chunk of stream) {
      const delta = chunk.choices[0]?.delta?.content || "";
      if (delta) {
        fullContent += delta;
        yield delta;
      }
      if (chunk.choices[0]?.finish_reason) {
        finishReason = chunk.choices[0].finish_reason;
      }
    }

    const latencyMs = Date.now() - startTime;

    // Note: Token usage is not available in streaming mode for OpenAI
    // We estimate based on content length (rough approximation)
    const estimatedTokens = Math.ceil(fullContent.length / 4);

    return {
      content: fullContent,
      model: options.model,
      tokensUsed: {
        prompt: 0, // Not available in stream
        completion: estimatedTokens,
        total: estimatedTokens,
      },
      finishReason,
      latencyMs,
    };
  }

  async getAvailableModels(apiKey: string): Promise<string[]> {
    try {
      const client = this.createClient(apiKey);
      const response = await client.models.list();

      return response.data
        .filter(
          (m) =>
            // ── Current generations (2026-08) ────────────────────────────
            m.id.startsWith("gpt-5.6-pro") ||
            m.id.startsWith("gpt-5.5-pro") ||
            m.id.startsWith("gpt-5.5") ||
            m.id.startsWith("gpt-5") ||
            m.id.startsWith("gpt-4.1") ||
            m.id.startsWith("gpt-4.1-mini") ||
            m.id.startsWith("o3") ||
            // ── Archived filters (legacy generations) ────────────────────
            // m.id.startsWith("gpt-4o") ||
            // m.id.startsWith("gpt-4-turbo") ||
            // m.id.startsWith("gpt-4") ||
            // m.id.startsWith("o1") ||
            // m.id.startsWith("gpt-3.5-turbo") ||
            false,
        )
        .map((m) => m.id)
        .sort()
        .reverse(); // Newest models first
    } catch {
      // Fallback when the /models endpoint is unavailable (2026-08 refresh).
      return [
        "gpt-5.6-pro",
        "gpt-5.5-pro",
        "gpt-5.5",
        "gpt-5",
        "gpt-4.1",
        "gpt-4.1-mini",
        "o3",
        // ── Archived (legacy generations — kept for reference) ────────────
        // "gpt-4o",
        // "gpt-4-turbo",
        // "gpt-4",
        // "o1",
        // "gpt-3.5-turbo",
      ];
    }
  }
}
