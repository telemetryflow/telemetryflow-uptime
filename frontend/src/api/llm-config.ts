import { collectorClient } from "./collector";
import { config } from "@/config";
import type { SamplingMode } from "@/types/llm";

// ==================== ENDPOINTS ====================

const LLM_CONFIG_ENDPOINTS = {
  PROVIDERS: "/api/v2/llm/providers",
  PROVIDER: (id: string) => `/api/v2/llm/providers/${id}`,
  PROVIDER_SET_DEFAULT: (id: string) =>
    `/api/v2/llm/providers/${id}/set-default`,
  PROVIDER_TEST: (id: string) => `/api/v2/llm/providers/${id}/validate`,
  PROVIDER_TEST_KEY: "/api/v2/llm/providers/test-key",
} as const;

// ==================== TYPES ====================

export interface LLMProvider {
  id: string;
  name: string;
  displayName: string;
  provider:
    | "anthropic"
    | "claude"
    | "openai"
    | "google"
    | "gemini"
    | "deepseek"
    | "qwen"
    | "ollama"
    | "mistral"
    | "grok"
    | "kimi"
    | "zhipu"
    | "mimo"
    | "openrouter"
    | "groq"
    | "together"
    | "fireworks"
    | "perplexity"
    | "nvidia"
    | "azure-openai"
    | "deepinfra"
    | "bedrock-mantle"
    | "custom";
  modelId: string;
  apiKey?: string;
  apiEndpoint?: string;
  enabled: boolean;
  isDefault: boolean;
  maxTokens?: number;
  temperature?: number;
  topP?: number;
  samplingMode?: SamplingMode;
  createdAt: string;
  updatedAt: string;
}

export interface CreateLLMProviderRequest {
  name: string;
  displayName: string;
  provider: string;
  modelId: string;
  apiKey?: string;
  apiEndpoint?: string;
  enabled?: boolean;
  isDefault?: boolean;
  maxTokens?: number;
  temperature?: number;
  topP?: number;
  samplingMode?: SamplingMode;
}

export interface UpdateLLMProviderRequest {
  name?: string;
  displayName?: string;
  modelId?: string;
  apiKey?: string;
  apiEndpoint?: string;
  enabled?: boolean;
  isDefault?: boolean;
  maxTokens?: number;
  temperature?: number;
  topP?: number;
  samplingMode?: SamplingMode;
}

// ==================== MOCK DATA ====================

let _mockProviders: LLMProvider[] | null = null;

export function getMockProviders(): LLMProvider[] {
  if (!_mockProviders) {
    _mockProviders = generateMockProviders();
  }
  return _mockProviders;
}

function generateMockProviders(): LLMProvider[] {
  const ts = "2025-01-01T00:00:00Z";
  const m = (
    provider: LLMProvider["provider"],
    modelId: string,
    displayName: string,
    apiEndpoint: string,
    maxTokens: number,
    temperature: number,
    isDefault: boolean,
    enabled: boolean,
    samplingMode?: SamplingMode,
    topP?: number,
  ): LLMProvider => ({
    id: `provider-${provider}-${modelId}`,
    name: displayName,
    displayName,
    provider,
    modelId,
    apiEndpoint,
    enabled,
    isDefault,
    maxTokens,
    temperature,
    samplingMode,
    topP,
    createdAt: ts,
    updatedAt: ts,
  });

  return [
    // ─── anthropic (16) ───
    m("anthropic", "claude-fable-5-1", "Anthropic Claude Fable 5.1", "https://api.anthropic.com", 16384, 0, false, false),
    m("anthropic", "claude-opus-5-5", "Anthropic Claude Opus 5.5", "https://api.anthropic.com", 16384, 0, false, false),
    m("anthropic", "claude-opus-5", "Anthropic Claude Opus 5", "https://api.anthropic.com", 16384, 0, false, false),
    m("anthropic", "claude-sonnet-5", "Anthropic Claude Sonnet 5", "https://api.anthropic.com", 8192, 0, false, false),
    m("anthropic", "claude-fable-5", "Anthropic Claude Fable 5", "https://api.anthropic.com", 16384, 0, false, false),
    m("anthropic", "claude-fable-1", "Anthropic Claude Fable 1", "https://api.anthropic.com", 16384, 0, false, false),
    m("anthropic", "claude-mythos-preview", "Anthropic Claude Mythos Preview", "https://api.anthropic.com", 16384, 0, false, false),
    m("anthropic", "claude-opus-4-8", "Anthropic Claude Opus 4.8", "https://api.anthropic.com", 16384, 0, true, true),
    m("anthropic", "claude-opus-4-7", "Anthropic Claude Opus 4.7", "https://api.anthropic.com", 16384, 0, false, true),
    m("anthropic", "claude-opus-4-6", "Anthropic Claude Opus 4.6", "https://api.anthropic.com", 8192, 0, false, true),
    m("anthropic", "claude-sonnet-4-6", "Anthropic Claude Sonnet 4.6", "https://api.anthropic.com", 8192, 0, false, false),
    m("anthropic", "claude-opus-4-5", "Anthropic Claude Opus 4.5", "https://api.anthropic.com", 8192, 0.7, false, false),
    m("anthropic", "claude-sonnet-4-5-20250929", "Anthropic Claude Sonnet 4.5", "https://api.anthropic.com", 8192, 0.7, false, false),
    m("anthropic", "claude-haiku-4-5", "Anthropic Claude Haiku 4.5", "https://api.anthropic.com", 8192, 0.7, false, false),
    m("anthropic", "claude-haiku-4-5-20251001", "Anthropic Claude Haiku 4.5 (Oct 2025)", "https://api.anthropic.com", 8192, 0.7, false, false),
    m("anthropic", "claude-sonnet-4-20250514", "Anthropic Claude Sonnet 4", "https://api.anthropic.com", 8192, 0.7, false, false),
    // ─── google (13) ───
    m("google", "gemini-3.8-flash", "Google Gemini 3.8 Flash", "https://generativelanguage.googleapis.com", 65536, 0.7, false, true),
    m("google", "gemini-3.7-flash", "Google Gemini 3.7 Flash", "https://generativelanguage.googleapis.com", 65536, 0.7, false, true),
    m("google", "gemini-3.6-flash", "Google Gemini 3.6 Flash", "https://generativelanguage.googleapis.com", 65536, 0.7, false, true),
    m("google", "gemini-3.5-flash", "Google Gemini 3.5 Flash", "https://generativelanguage.googleapis.com", 65536, 0.7, false, false),
    m("google", "gemini-3.5-flash-lite", "Google Gemini 3.5 Flash-Lite", "https://generativelanguage.googleapis.com", 65536, 0.7, false, false),
    m("google", "gemini-3.1-pro-preview", "Google Gemini 3.1 Pro Preview", "https://generativelanguage.googleapis.com", 65536, 0.7, false, false),
    m("google", "gemini-3.1-flash-lite", "Google Gemini 3.1 Flash-Lite", "https://generativelanguage.googleapis.com", 65536, 0.7, false, false),
    m("google", "gemini-3-flash-preview", "Google Gemini 3 Flash Preview", "https://generativelanguage.googleapis.com", 65536, 0.7, false, false),
    m("google", "gemini-2.5-pro", "Google Gemini 2.5 Pro", "https://generativelanguage.googleapis.com", 65536, 0.7, false, false),
    m("google", "gemini-2.5-flash", "Google Gemini 2.5 Flash", "https://generativelanguage.googleapis.com", 65536, 0.7, false, false),
    m("google", "gemini-2.5-flash-lite", "Google Gemini 2.5 Flash-Lite", "https://generativelanguage.googleapis.com", 65536, 0.7, false, false),
    m("google", "gemini-1.5-pro", "Google Gemini 1.5 Pro", "https://generativelanguage.googleapis.com", 8192, 0.7, false, false),
    m("google", "gemini-1.5-flash", "Google Gemini 1.5 Flash", "https://generativelanguage.googleapis.com", 8192, 0.7, false, false),
    // ─── openai (17) ───
    m("openai", "gpt-6-astra", "OpenAI GPT-6 Astra", "https://api.openai.com/v1", 16384, 0.8, false, false),
    m("openai", "gpt-6-sol", "OpenAI GPT-6 Sol", "https://api.openai.com/v1", 16384, 0.8, false, false),
    m("openai", "gpt-6-luna", "OpenAI GPT-6 Luna", "https://api.openai.com/v1", 16384, 0.8, false, false),
    m("openai", "gpt-5.6-sol", "OpenAI GPT-5.6 Sol", "https://api.openai.com/v1", 16384, 0.8, false, false),
    m("openai", "gpt-5.6-terra", "OpenAI GPT-5.6 Terra", "https://api.openai.com/v1", 16384, 0.8, false, false),
    m("openai", "gpt-5.6-luna", "OpenAI GPT-5.6 Luna", "https://api.openai.com/v1", 16384, 0.8, false, false),
    m("openai", "gpt-5.6", "OpenAI GPT-5.6", "https://api.openai.com/v1", 16384, 0.8, false, false),
    m("openai", "gpt-5.5", "OpenAI GPT-5.5", "https://api.openai.com/v1", 16384, 0.8, false, false),
    m("openai", "gpt-5.4-pro", "OpenAI GPT-5.4 Pro", "https://api.openai.com/v1", 16384, 0.8, false, false),
    m("openai", "gpt-5.4", "OpenAI GPT-5.4", "https://api.openai.com/v1", 8192, 0.8, false, false),
    m("openai", "gpt-5.4-mini", "OpenAI GPT-5.4 Mini", "https://api.openai.com/v1", 8192, 0.8, false, false),
    m("openai", "gpt-5.4-nano", "OpenAI GPT-5.4 Nano", "https://api.openai.com/v1", 8192, 0.8, false, false),
    m("openai", "gpt-5", "OpenAI GPT-5", "https://api.openai.com/v1", 8192, 0.8, false, false),
    m("openai", "gpt-4.1", "OpenAI GPT-4.1", "https://api.openai.com/v1", 8192, 0.8, false, false),
    m("openai", "gpt-4.1-mini", "OpenAI GPT-4.1 Mini", "https://api.openai.com/v1", 8192, 0.8, false, false),
    m("openai", "o3", "OpenAI o3", "https://api.openai.com/v1", 8192, 0.8, false, false),
    m("openai", "o4-mini", "OpenAI o4 Mini", "https://api.openai.com/v1", 8192, 0.8, false, false),
    // ─── deepseek (3) ───
    m("deepseek", "deepseek-flash", "DeepSeek V4.1 Flash", "https://api.deepseek.com", 16384, 0.7, false, false),
    m("deepseek", "deepseek-v4-pro", "DeepSeek V4 Pro", "https://api.deepseek.com", 16384, 0.7, false, false),
    m("deepseek", "deepseek-v4-flash", "DeepSeek V4 Flash", "https://api.deepseek.com", 16384, 0.7, false, false),
    // ─── qwen (18) ───
    m("qwen", "qwen3.8-max", "Alibaba Qwen3.8 Max", "https://dashscope.aliyuncs.com/compatible-mode/v1", 16384, 0.7, false, false),
    m("qwen", "qwen3.8-flash", "Alibaba Qwen3.8 Flash", "https://dashscope.aliyuncs.com/compatible-mode/v1", 8192, 0.7, false, false),
    m("qwen", "qwen3.7-max", "Alibaba Qwen3.7 Max", "https://dashscope.aliyuncs.com/compatible-mode/v1", 16384, 0.7, false, false),
    m("qwen", "qwen3.7-max-preview", "Alibaba Qwen3.7 Max Preview", "https://dashscope.aliyuncs.com/compatible-mode/v1", 16384, 0.7, false, false),
    m("qwen", "qwen3.6-max-preview", "Alibaba Qwen3.6 Max Preview", "https://dashscope.aliyuncs.com/compatible-mode/v1", 16384, 0.7, false, false),
    m("qwen", "qwen3-max", "Alibaba Qwen3 Max", "https://dashscope.aliyuncs.com/compatible-mode/v1", 16384, 0.7, false, false),
    m("qwen", "qwen3.6-plus", "Alibaba Qwen3.6 Plus", "https://dashscope.aliyuncs.com/compatible-mode/v1", 16384, 0.7, false, false),
    m("qwen", "qwen3.6-flash", "Alibaba Qwen3.6 Flash", "https://dashscope.aliyuncs.com/compatible-mode/v1", 8192, 0.7, false, false),
    m("qwen", "qwen3.6-35b-a3b", "Alibaba Qwen3.6 35B A3B", "https://dashscope.aliyuncs.com/compatible-mode/v1", 8192, 0.7, false, false),
    m("qwen", "qwen3.6-27b", "Alibaba Qwen3.6 27B", "https://dashscope.aliyuncs.com/compatible-mode/v1", 8192, 0.7, false, false),
    m("qwen", "qwen3.5-plus", "Alibaba Qwen3.5 Plus", "https://dashscope.aliyuncs.com/compatible-mode/v1", 8192, 0.7, false, false),
    m("qwen", "qwen3.5-9b", "Alibaba Qwen3.5 9B", "https://dashscope.aliyuncs.com/compatible-mode/v1", 8192, 0.7, false, false),
    m("qwen", "qwen3.5-35b-a3b", "Alibaba Qwen3.5 35B A3B", "https://dashscope.aliyuncs.com/compatible-mode/v1", 8192, 0.7, false, false),
    m("qwen", "qwen3.5-27b", "Alibaba Qwen3.5 27B", "https://dashscope.aliyuncs.com/compatible-mode/v1", 8192, 0.7, false, false),
    m("qwen", "qwen3.5-122b-a10b", "Alibaba Qwen3.5 122B A10B", "https://dashscope.aliyuncs.com/compatible-mode/v1", 8192, 0.7, false, false),
    m("qwen", "qwen3.7-plus", "Alibaba Qwen3.7 Plus", "https://dashscope.aliyuncs.com/compatible-mode/v1", 16384, 0.7, false, false),
    m("qwen", "qwen3.7-flash", "Alibaba Qwen3.7 Flash", "https://dashscope.aliyuncs.com/compatible-mode/v1", 8192, 0.7, false, false),
    m("qwen", "qwen3.6-122b-a10b", "Alibaba Qwen3.6 122B A10B", "https://dashscope.aliyuncs.com/compatible-mode/v1", 8192, 0.7, false, false),
    // ─── ollama (16) ───
    m("ollama", "qwen3.8:27b", "Ollama Qwen3.8 27B", "http://localhost:11434/v1", 8192, 0.7, false, false),
    m("ollama", "qwen3.6:27b", "Ollama Qwen3.6 27B", "http://localhost:11434/v1", 8192, 0.7, false, false),
    m("ollama", "qwen3.5:27b", "Ollama Qwen3.5 27B", "http://localhost:11434/v1", 8192, 0.7, false, false),
    m("ollama", "qwen3:32b", "Ollama Qwen3 32B", "http://localhost:11434/v1", 8192, 0.7, false, false),
    m("ollama", "llama4:maverick", "Ollama Llama 4 Maverick", "http://localhost:11434/v1", 8192, 0.7, false, false),
    m("ollama", "llama4:scout", "Ollama Llama 4 Scout", "http://localhost:11434/v1", 8192, 0.7, false, false),
    m("ollama", "llama3.3:70b", "Ollama Llama 3.3 70B", "http://localhost:11434/v1", 8192, 0.7, false, false),
    m("ollama", "gpt-oss:20b", "Ollama gpt-oss 20B", "http://localhost:11434/v1", 8192, 0.7, false, false),
    m("ollama", "gemma4:26b", "Ollama Gemma 4 26B", "http://localhost:11434/v1", 8192, 0.7, false, false),
    m("ollama", "gemma4:12b", "Ollama Gemma 4 12B", "http://localhost:11434/v1", 8192, 0.7, false, false),
    m("ollama", "gemma3:27b", "Ollama Gemma 3 27B", "http://localhost:11434/v1", 8192, 0.7, false, false),
    m("ollama", "deepseek-r1:70b", "Ollama DeepSeek R1 70B", "http://localhost:11434/v1", 8192, 0.7, false, false),
    m("ollama", "deepseek-r1:32b", "Ollama DeepSeek R1 32B", "http://localhost:11434/v1", 8192, 0.7, false, false),
    m("ollama", "phi4:14b", "Ollama Phi-4 14B", "http://localhost:11434/v1", 8192, 0.7, false, false),
    m("ollama", "mistral-small:24b", "Ollama Mistral Small 24B", "http://localhost:11434/v1", 8192, 0.7, false, false),
    m("ollama", "granite4:3b", "Ollama Granite 4 3B", "http://localhost:11434/v1", 8192, 0.7, false, false),
    // ─── mistral (10) ───
    m("mistral", "mistral-medium-2604", "Mistral Medium 3.5", "https://api.mistral.ai/v1", 16384, 0.7, false, false),
    m("mistral", "mistral-small-2603", "Mistral Small 4", "https://api.mistral.ai/v1", 8192, 0.7, false, false),
    m("mistral", "mistral-large-2512", "Mistral Large 3", "https://api.mistral.ai/v1", 16384, 0.7, false, false),
    m("mistral", "codestral-2508", "Mistral Codestral (25.08)", "https://api.mistral.ai/v1", 16384, 0.5, false, false),
    m("mistral", "ministral-14b-2512", "Mistral Ministral 3 14B", "https://api.mistral.ai/v1", 8192, 0.7, false, false),
    m("mistral", "ministral-8b-2512", "Mistral Ministral 3 8B", "https://api.mistral.ai/v1", 8192, 0.7, false, false),
    m("mistral", "ministral-3b-2512", "Mistral Ministral 3 3B", "https://api.mistral.ai/v1", 4096, 0.7, false, false),
    m("mistral", "mistral-large-2601", "Mistral Large 3.1", "https://api.mistral.ai/v1", 16384, 0.7, false, false),
    m("mistral", "mistral-small-2606", "Mistral Small 4.1", "https://api.mistral.ai/v1", 8192, 0.7, false, false),
    m("mistral", "codestral-2512", "Mistral Codestral 3", "https://api.mistral.ai/v1", 16384, 0.5, false, false),
    // ─── grok (14) ───
    m("grok", "grok-4.7", "xAI Grok 4.7", "https://api.x.ai/v1", 16384, 0.7, false, false),
    m("grok", "grok-4.6", "xAI Grok 4.6", "https://api.x.ai/v1", 16384, 0.7, false, false),
    m("grok", "grok-4.5", "xAI Grok 4.5", "https://api.x.ai/v1", 16384, 0.7, false, false),
    m("grok", "grok-4.3", "xAI Grok 4.3", "https://api.x.ai/v1", 16384, 0.7, false, false),
    m("grok", "grok-4.20-multi-agent-0309", "xAI Grok 4.20 Multi-Agent", "https://api.x.ai/v1", 16384, 0.7, false, false),
    m("grok", "grok-4.20-0309-reasoning", "xAI Grok 4.20 Reasoning", "https://api.x.ai/v1", 16384, 0.7, false, false),
    m("grok", "grok-4.20-0309-non-reasoning", "xAI Grok 4.20 Non-Reasoning", "https://api.x.ai/v1", 16384, 0.7, false, false),
    m("grok", "grok-build-0.1", "xAI Grok Build 0.1", "https://api.x.ai/v1", 16384, 0.7, false, false),
    m("grok", "grok-4-1-fast-reasoning", "xAI Grok 4.1 Fast Reasoning", "https://api.x.ai/v1", 8192, 0.7, false, false),
    m("grok", "grok-4-1-fast-non-reasoning", "xAI Grok 4.1 Fast Non-Reasoning", "https://api.x.ai/v1", 8192, 0.7, false, false),
    m("grok", "grok-3", "xAI Grok 3", "https://api.x.ai/v1", 8192, 0.7, false, false),
    m("grok", "grok-3-mini", "xAI Grok 3 Mini", "https://api.x.ai/v1", 8192, 0.7, false, false),
    m("grok", "grok-2", "xAI Grok 2", "https://api.x.ai/v1", 8192, 0.7, false, false),
    m("grok", "grok-2-mini", "xAI Grok 2 Mini", "https://api.x.ai/v1", 4096, 0.7, false, false),
    // ─── kimi (4) ───
    m("kimi", "kimi-k3", "Kimi K3", "https://api.moonshot.ai/v1", 16384, 0.7, false, false),
    m("kimi", "kimi-k2.7-code", "Kimi K2.7 Code", "https://api.moonshot.ai/v1", 16384, 0.7, false, false),
    m("kimi", "kimi-k2.7-code-highspeed", "Kimi K2.7 Code Highspeed", "https://api.moonshot.ai/v1", 16384, 0.7, false, false),
    m("kimi", "kimi-k2.6", "Kimi K2.6", "https://api.moonshot.ai/v1", 16384, 0.7, false, false),
    // ─── zhipu (17) ───
    m("zhipu", "glm-5.3", "Zhipu GLM-5.3", "https://open.bigmodel.cn/api/paas/v4", 16384, 0.7, false, false),
    m("zhipu", "glm-5.3-flashx", "Zhipu GLM-5.3 FlashX", "https://open.bigmodel.cn/api/paas/v4", 16384, 0.7, false, false),
    m("zhipu", "glm-5.3-flash", "Zhipu GLM-5.3 Flash", "https://open.bigmodel.cn/api/paas/v4", 16384, 0.7, false, false),
    m("zhipu", "glm-5.2", "Zhipu GLM-5.2", "https://open.bigmodel.cn/api/paas/v4", 16384, 0.7, false, false),
    m("zhipu", "glm-5.1", "Zhipu GLM-5.1", "https://open.bigmodel.cn/api/paas/v4", 16384, 0.7, false, false),
    m("zhipu", "glm-5-turbo", "Zhipu GLM-5 Turbo", "https://open.bigmodel.cn/api/paas/v4", 16384, 0.7, false, false),
    m("zhipu", "glm-5", "Zhipu GLM-5", "https://open.bigmodel.cn/api/paas/v4", 16384, 0.7, false, false),
    m("zhipu", "glm-4.7-flashx", "Zhipu GLM-4.7 FlashX", "https://open.bigmodel.cn/api/paas/v4", 8192, 0.7, false, false),
    m("zhipu", "glm-4.7-flash", "Zhipu GLM-4.7 Flash", "https://open.bigmodel.cn/api/paas/v4", 8192, 0.7, false, false),
    m("zhipu", "glm-4.7", "Zhipu GLM-4.7", "https://open.bigmodel.cn/api/paas/v4", 8192, 0.7, false, false),
    m("zhipu", "glm-4.6", "Zhipu GLM-4.6", "https://open.bigmodel.cn/api/paas/v4", 8192, 0.7, false, false),
    m("zhipu", "glm-4.5", "Zhipu GLM-4.5", "https://open.bigmodel.cn/api/paas/v4", 8192, 0.7, false, false),
    m("zhipu", "glm-4.5-air", "Zhipu GLM-4.5 Air", "https://open.bigmodel.cn/api/paas/v4", 4096, 0.7, false, false),
    m("zhipu", "glm-4-flash", "Zhipu GLM-4 Flash", "https://open.bigmodel.cn/api/paas/v4", 4096, 0.7, false, false),
    m("zhipu", "glm-4", "Zhipu GLM-4", "https://open.bigmodel.cn/api/paas/v4", 4096, 0.7, false, false),
    m("zhipu", "glm-5.2-flash", "Zhipu GLM-5.2 Flash", "https://open.bigmodel.cn/api/paas/v4", 8192, 0.7, false, false),
    m("zhipu", "glm-5.1-air", "Zhipu GLM-5.1 Air", "https://open.bigmodel.cn/api/paas/v4", 16384, 0.7, false, false),
    // ─── mimo (15) ───
    m("mimo", "mimo-v2.6-pro", "Xiaomi MiMo-V2.6 Pro", "https://api.xiaomimimo.com/v1", 16384, 0.7, false, false),
    m("mimo", "mimo-v2.6-pro-ultraspeed", "Xiaomi MiMo-V2.6 Pro UltraSpeed", "https://api.xiaomimimo.com/v1", 16384, 0.7, false, false),
    m("mimo", "mimo-v2.5-pro", "Xiaomi MiMo-V2.5 Pro", "https://api.xiaomimimo.com/v1", 16384, 0.7, false, false),
    m("mimo", "mimo-v2.5", "Xiaomi MiMo-V2.5", "https://api.xiaomimimo.com/v1", 16384, 0.7, false, false),
    m("mimo", "mimo-v2-omni", "Xiaomi MiMo-V2-Omni", "https://api.xiaomimimo.com/v1", 8192, 0.7, false, false),
    m("mimo", "mimo-v2-pro", "Xiaomi MiMo-V2-Pro", "https://api.xiaomimimo.com/v1", 16384, 0.7, false, false),
    m("mimo", "mimo-v2-flash", "Xiaomi MiMo-V2-Flash", "https://api.xiaomimimo.com/v1", 8192, 0.7, false, false),
    m("mimo", "mimo-v2-tts", "Xiaomi MiMo-V2-TTS", "https://api.xiaomimimo.com/v1", 4096, 0.7, false, false),
    m("mimo", "mimo-7b", "Xiaomi MiMo-7B", "https://api.xiaomimimo.com/v1", 4096, 0.7, false, false),
    m("mimo", "mimo-vl-7b", "Xiaomi MiMo-VL-7B", "https://api.xiaomimimo.com/v1", 4096, 0.7, false, false),
    m("mimo", "mimo-v2.5-lite", "Xiaomi MiMo-V2.5 Lite", "https://api.xiaomimimo.com/v1", 4096, 0.7, false, false),
    m("mimo", "mimo-7b-0321", "Xiaomi MiMo-7B-0321", "https://api.xiaomimimo.com/v1", 4096, 0.7, false, false),
    m("mimo", "mimo-v2.6", "Xiaomi MiMo-V2.6", "https://api.xiaomimimo.com/v1", 16384, 0.7, false, false),
    m("mimo", "mimo-v2.6-flash", "Xiaomi MiMo-V2.6 Flash", "https://api.xiaomimimo.com/v1", 8192, 0.7, false, false),
    m("mimo", "mimo-v2.6-lite", "Xiaomi MiMo-V2.6 Lite", "https://api.xiaomimimo.com/v1", 4096, 0.7, false, false),
    // ─── custom (1) ───
    m("custom", "custom-model-v1", "Custom API Endpoint", "http://localhost:8000/v1", 2048, 0.7, false, false),
    // ─── openrouter (23) ───
    m("openrouter", "anthropic/claude-sonnet-5", "OpenRouter Claude Sonnet 5", "https://openrouter.ai/api/v1", 65536, 0.7, false, false),
    m("openrouter", "openai/gpt-6-astra-pro", "OpenRouter GPT-6 Astra Pro", "https://openrouter.ai/api/v1", 65536, 0.7, false, false),
    m("openrouter", "openai/gpt-6-astra", "OpenRouter GPT-6 Astra", "https://openrouter.ai/api/v1", 65536, 0.7, false, false),
    m("openrouter", "anthropic/claude-opus-5.5", "OpenRouter Claude Opus 5.5", "https://openrouter.ai/api/v1", 65536, 0.7, false, false),
    m("openrouter", "openai/gpt-6-sol-pro", "OpenRouter GPT-6 Sol Pro", "https://openrouter.ai/api/v1", 65536, 0.7, false, false),
    m("openrouter", "openai/gpt-6-sol", "OpenRouter GPT-6 Sol", "https://openrouter.ai/api/v1", 65536, 0.7, false, false),
    m("openrouter", "x-ai/grok-4.7", "OpenRouter Grok 4.7", "https://openrouter.ai/api/v1", 65536, 0.7, false, false),
    m("openrouter", "z-ai/glm-5.3-flashx", "OpenRouter GLM-5.3 FlashX", "https://openrouter.ai/api/v1", 65536, 0.7, false, false),
    m("openrouter", "anthropic/claude-fable-1", "OpenRouter Claude Fable 1", "https://openrouter.ai/api/v1", 65536, 0.7, false, false),
    m("openrouter", "anthropic/claude-opus-4-8", "OpenRouter Claude Opus 4.8", "https://openrouter.ai/api/v1", 65536, 0.7, false, false),
    m("openrouter", "anthropic/claude-sonnet-4-7", "OpenRouter Claude Sonnet 4.7", "https://openrouter.ai/api/v1", 65536, 0.7, false, false),
    m("openrouter", "openai/gpt-5.6-pro", "OpenRouter GPT-5.6 Pro", "https://openrouter.ai/api/v1", 65536, 0.7, false, false),
    m("openrouter", "openai/gpt-5.5-pro", "OpenRouter GPT-5.5 Pro", "https://openrouter.ai/api/v1", 65536, 0.7, false, false),
    m("openrouter", "google/gemini-3.6-pro-preview", "OpenRouter Gemini 3.6 Pro", "https://openrouter.ai/api/v1", 65536, 0.7, false, false),
    m("openrouter", "google/gemini-3.6-flash", "OpenRouter Gemini 3.6 Flash", "https://openrouter.ai/api/v1", 65536, 0.7, false, false),
    m("openrouter", "deepseek/deepseek-v4.1-pro", "OpenRouter DeepSeek V4.1 Pro", "https://openrouter.ai/api/v1", 65536, 0.7, false, false),
    m("openrouter", "deepseek/deepseek-v4-flash", "OpenRouter DeepSeek V4 Flash", "https://openrouter.ai/api/v1", 65536, 0.7, false, false),
    m("openrouter", "qwen/qwen3.7-max-preview", "OpenRouter Qwen3.7 Max", "https://openrouter.ai/api/v1", 65536, 0.7, false, false),
    m("openrouter", "zhipu/glm-5.3", "OpenRouter GLM-5.3", "https://openrouter.ai/api/v1", 65536, 0.7, false, false),
    m("openrouter", "x-ai/grok-4.20-0309", "OpenRouter Grok 4.20", "https://openrouter.ai/api/v1", 65536, 0.7, false, false),
    m("openrouter", "moonshotai/kimi-k2.6", "OpenRouter Kimi K2.6", "https://openrouter.ai/api/v1", 65536, 0.7, false, false),
    m("openrouter", "meta-llama/llama-4-maverick", "OpenRouter Llama 4 Maverick", "https://openrouter.ai/api/v1", 65536, 0.7, false, false),
    m("openrouter", "mistralai/mistral-medium-2508", "OpenRouter Mistral Medium 3.1", "https://openrouter.ai/api/v1", 65536, 0.7, false, false),
    // ─── groq (6) ───
    m("groq", "llama-3.3-70b-versatile", "Groq Llama 3.3 70B Versatile", "https://api.groq.com/openai/v1", 8192, 0.7, false, false),
    m("groq", "llama-3.1-8b-instant", "Groq Llama 3.1 8B Instant", "https://api.groq.com/openai/v1", 8192, 0.7, false, false),
    m("groq", "openai/gpt-oss-120b", "Groq GPT-OSS 120B", "https://api.groq.com/openai/v1", 32768, 0.7, false, false),
    m("groq", "qwen/qwen3.8-27b", "Groq Qwen3.8 27B", "https://api.groq.com/openai/v1", 16384, 0.7, false, false),
    m("groq", "openai/gpt-oss-20b", "Groq GPT-OSS 20B", "https://api.groq.com/openai/v1", 16384, 0.7, false, false),
    m("groq", "minimaxai/minimax-m2.7", "Groq MiniMax M2.7", "https://api.groq.com/openai/v1", 16384, 0.7, false, false),
    // ─── together (7) ───
    m("together", "meta-llama/Llama-3.3-70B-Instruct-Turbo", "Together Llama 3.3 70B Turbo", "https://api.together.xyz/v1", 16384, 0.7, false, false),
    m("together", "deepseek-ai/DeepSeek-V4-Pro-0813", "Together DeepSeek V4 Pro", "https://api.together.xyz/v1", 16384, 0.7, false, false),
    m("together", "Qwen/Qwen3.7-Max", "Together Qwen3.7 Max", "https://api.together.xyz/v1", 16384, 0.7, false, false),
    m("together", "Qwen/Qwen3.8-2.4T-A95B", "Together Qwen3.8 2.4T A95B", "https://api.together.xyz/v1", 16384, 0.7, false, false),
    m("together", "moonshotai/Kimi-K3", "Together Kimi K3", "https://api.together.xyz/v1", 16384, 0.7, false, false),
    m("together", "zai-org/GLM-5.3", "Together GLM-5.3", "https://api.together.xyz/v1", 16384, 0.7, false, false),
    m("together", "deepseek-ai/DeepSeek-V4.1-Flash", "Together DeepSeek V4.1 Flash", "https://api.together.xyz/v1", 16384, 0.7, false, false),
    // ─── fireworks (6) ───
    m("fireworks", "accounts/fireworks/models/llama-v3p3-70b-instruct", "Fireworks Llama 3.3 70B Instruct", "https://api.fireworks.ai/inference/v1", 16384, 0.7, false, false),
    m("fireworks", "accounts/fireworks/models/deepseek-v4-pro-0813", "Fireworks DeepSeek V4 Pro", "https://api.fireworks.ai/inference/v1", 16384, 0.7, false, false),
    m("fireworks", "accounts/fireworks/models/kimi-k3", "Fireworks Kimi K3", "https://api.fireworks.ai/inference/v1", 16384, 0.7, false, false),
    m("fireworks", "accounts/fireworks/models/qwen2p5-72b-instruct", "Fireworks Qwen2.5 72B Instruct", "https://api.fireworks.ai/inference/v1", 8192, 0.7, false, false),
    m("fireworks", "accounts/fireworks/models/deepseek-v4-flash", "Fireworks DeepSeek V4 Flash", "https://api.fireworks.ai/inference/v1", 16384, 0.7, false, false),
    m("fireworks", "accounts/fireworks/models/qwen3-235b-a22b", "Fireworks Qwen3 235B A22B", "https://api.fireworks.ai/inference/v1", 16384, 0.7, false, false),
    // ─── perplexity (4) ───
    m("perplexity", "sonar-pro", "Perplexity Sonar Pro", "https://api.perplexity.ai", 8192, 0.7, false, false),
    m("perplexity", "sonar", "Perplexity Sonar", "https://api.perplexity.ai", 8192, 0.7, false, false),
    m("perplexity", "sonar-reasoning-pro", "Perplexity Sonar Reasoning Pro", "https://api.perplexity.ai", 8192, 0.7, false, false),
    m("perplexity", "sonar-deep-research", "Perplexity Sonar Deep Research", "https://api.perplexity.ai", 8192, 0.7, false, false),
    // ─── nvidia (6) ───
    m("nvidia", "nvidia/nemotron-3-ultra-550b-a55b", "NVIDIA Nemotron 3 Ultra 550B", "https://integrate.api.nvidia.com/v1", 16384, 0.7, false, false),
    m("nvidia", "nvidia/nemotron-3-super-120b-a12b", "NVIDIA Nemotron 3 Super 120B", "https://integrate.api.nvidia.com/v1", 16384, 0.7, false, false),
    m("nvidia", "deepseek-ai/deepseek-v4.1-flash", "NVIDIA DeepSeek V4.1 Flash", "https://integrate.api.nvidia.com/v1", 16384, 0.7, false, false),
    m("nvidia", "meta/llama-3.3-70b-instruct", "NVIDIA Llama 3.3 70B Instruct", "https://integrate.api.nvidia.com/v1", 16384, 0.7, false, false),
    m("nvidia", "nvidia/llama-3.3-nemotron-super-49b-v1", "NVIDIA Nemotron Super 49B", "https://integrate.api.nvidia.com/v1", 8192, 0.7, false, false),
    m("nvidia", "deepseek-ai/deepseek-r1", "NVIDIA DeepSeek R1", "https://integrate.api.nvidia.com/v1", 8192, 0.7, false, false),
    // ─── azure-openai (13) ───
    m("azure-openai", "gpt-6-astra", "Azure OpenAI GPT-6 Astra", "https://YOUR-RESOURCE.openai.azure.com", 16384, 0.7, false, false),
    m("azure-openai", "gpt-6-sol", "Azure OpenAI GPT-6 Sol", "https://YOUR-RESOURCE.openai.azure.com", 16384, 0.7, false, false),
    m("azure-openai", "gpt-6-luna", "Azure OpenAI GPT-6 Luna", "https://YOUR-RESOURCE.openai.azure.com", 16384, 0.7, false, false),
    m("azure-openai", "gpt-5.6-sol", "Azure OpenAI GPT-5.6 Sol", "https://YOUR-RESOURCE.openai.azure.com", 16384, 0.7, false, false),
    m("azure-openai", "gpt-5.6-terra", "Azure OpenAI GPT-5.6 Terra", "https://YOUR-RESOURCE.openai.azure.com", 16384, 0.7, false, false),
    m("azure-openai", "gpt-5.6-luna", "Azure OpenAI GPT-5.6 Luna", "https://YOUR-RESOURCE.openai.azure.com", 16384, 0.7, false, false),
    m("azure-openai", "gpt-5.5", "Azure OpenAI GPT-5.5", "https://YOUR-RESOURCE.openai.azure.com", 16384, 0.7, false, false),
    m("azure-openai", "gpt-5", "Azure OpenAI GPT-5", "https://YOUR-RESOURCE.openai.azure.com", 16384, 0.7, false, false),
    m("azure-openai", "o3", "Azure OpenAI o3", "https://YOUR-RESOURCE.openai.azure.com", 16384, 0.7, false, false),
    m("azure-openai", "o4-mini", "Azure OpenAI o4 Mini", "https://YOUR-RESOURCE.openai.azure.com", 8192, 0.7, false, false),
    m("azure-openai", "gpt-4.1", "Azure OpenAI GPT-4.1", "https://YOUR-RESOURCE.openai.azure.com", 16384, 0.7, false, false),
    m("azure-openai", "gpt-4o", "Azure OpenAI GPT-4o", "https://YOUR-RESOURCE.openai.azure.com", 16384, 0.7, false, false),
    m("azure-openai", "gpt-4o-mini", "Azure OpenAI GPT-4o Mini", "https://YOUR-RESOURCE.openai.azure.com", 8192, 0.7, false, false),
    // ─── deepinfra (9) ───
    m("deepinfra", "moonshotai/Kimi-K3", "DeepInfra Kimi K3", "https://api.deepinfra.com/v1/openai", 16384, 0.7, false, false),
    m("deepinfra", "zai-org/GLM-5.3", "DeepInfra GLM-5.3", "https://api.deepinfra.com/v1/openai", 16384, 0.7, false, false),
    m("deepinfra", "deepseek-ai/DeepSeek-V4.1-Flash", "DeepInfra DeepSeek V4.1 Flash", "https://api.deepinfra.com/v1/openai", 16384, 0.7, false, false),
    m("deepinfra", "Qwen/Qwen3.8-2.4T-A95B", "DeepInfra Qwen3.8 2.4T A95B", "https://api.deepinfra.com/v1/openai", 16384, 0.7, false, false),
    m("deepinfra", "deepseek-ai/DeepSeek-V3.2", "DeepInfra DeepSeek V3.2", "https://api.deepinfra.com/v1/openai", 16384, 0.7, false, false),
    m("deepinfra", "XiaomiMiMo/MiMo-V2.6-Pro", "DeepInfra MiMo V2.6 Pro", "https://api.deepinfra.com/v1/openai", 16384, 0.7, false, false),
    m("deepinfra", "meta-llama/Llama-3.3-70B-Instruct", "DeepInfra Llama 3.3 70B Instruct", "https://api.deepinfra.com/v1/openai", 16384, 0.7, false, false),
    m("deepinfra", "deepseek-ai/DeepSeek-V3", "DeepInfra DeepSeek V3", "https://api.deepinfra.com/v1/openai", 8192, 0.7, false, false),
    m("deepinfra", "Qwen/Qwen2.5-72B-Instruct", "DeepInfra Qwen2.5 72B Instruct", "https://api.deepinfra.com/v1/openai", 8192, 0.7, false, false),
    // ─── bedrock-mantle (18) ───
    m("bedrock-mantle", "anthropic.claude-opus-5-5", "Bedrock Claude Opus 5.5", "https://bedrock-mantle.us-east-1.api.aws/v1", 16384, 0.7, false, true),
    m("bedrock-mantle", "anthropic.claude-fable-5-1", "Bedrock Claude Fable 5.1", "https://bedrock-mantle.us-east-1.api.aws/v1", 16384, 0.7, false, false),
    m("bedrock-mantle", "anthropic.claude-opus-5", "Bedrock Claude Opus 5", "https://bedrock-mantle.us-east-1.api.aws/v1", 16384, 0.7, false, false),
    m("bedrock-mantle", "openai.gpt-6-astra", "Bedrock GPT-6 Astra", "https://bedrock-mantle.us-east-1.api.aws/v1", 16384, 0.7, false, false),
    m("bedrock-mantle", "openai.gpt-6-sol", "Bedrock GPT-6 Sol", "https://bedrock-mantle.us-east-1.api.aws/v1", 16384, 0.7, false, false),
    m("bedrock-mantle", "openai.gpt-oss-120b", "Bedrock GPT-OSS 120B", "https://bedrock-mantle.us-east-1.api.aws/v1", 16384, 0.7, false, true),
    m("bedrock-mantle", "amazon.nova-premier", "Bedrock Amazon Nova Premier", "https://bedrock-mantle.us-east-1.api.aws/v1", 16384, 0.7, false, false),
    m("bedrock-mantle", "amazon.nova-pro", "Bedrock Amazon Nova Pro", "https://bedrock-mantle.us-east-1.api.aws/v1", 16384, 0.7, false, false),
    m("bedrock-mantle", "amazon.nova-lite", "Bedrock Amazon Nova Lite", "https://bedrock-mantle.us-east-1.api.aws/v1", 16384, 0.7, false, false),
    m("bedrock-mantle", "meta.llama4-maverick", "Bedrock Llama 4 Maverick", "https://bedrock-mantle.us-east-1.api.aws/v1", 8192, 0.7, false, false),
    m("bedrock-mantle", "meta.llama4-scout", "Bedrock Llama 4 Scout", "https://bedrock-mantle.us-east-1.api.aws/v1", 8192, 0.7, false, false),
    m("bedrock-mantle", "meta.llama3-3-70b-instruct", "Bedrock Llama 3.3 70B Instruct", "https://bedrock-mantle.us-east-1.api.aws/v1", 8192, 0.7, false, false),
    m("bedrock-mantle", "deepseek.v3-2", "Bedrock DeepSeek V3.2", "https://bedrock-mantle.us-east-1.api.aws/v1", 8192, 0.7, false, true),
    m("bedrock-mantle", "deepseek.r1", "Bedrock DeepSeek R1", "https://bedrock-mantle.us-east-1.api.aws/v1", 8192, 0.7, false, false),
    m("bedrock-mantle", "deepseek.v3", "Bedrock DeepSeek V3", "https://bedrock-mantle.us-east-1.api.aws/v1", 8192, 0.7, false, false),
    m("bedrock-mantle", "mistral.mistral-large-3", "Bedrock Mistral Large 3", "https://bedrock-mantle.us-east-1.api.aws/v1", 8192, 0.7, false, false),
    m("bedrock-mantle", "mistral.pixtral-large", "Bedrock Pixtral Large", "https://bedrock-mantle.us-east-1.api.aws/v1", 8192, 0.7, false, false),
    m("bedrock-mantle", "mistral.magistral-small", "Bedrock Magistral Small", "https://bedrock-mantle.us-east-1.api.aws/v1", 8192, 0.7, false, false),
  ];
}

// ==================== TRANSFORM ====================

function transformProvider(raw: any): LLMProvider {
  return {
    id: raw.id,
    name: raw.name,
    displayName: raw.name,
    provider: raw.providerType ?? raw.provider,
    modelId: raw.modelId,
    apiKey: raw.apiKeyHint,
    apiEndpoint: raw.baseUrl ?? raw.apiEndpoint,
    enabled: raw.isActive ?? raw.enabled ?? false,
    isDefault: raw.isDefault ?? false,
    maxTokens: raw.modelConfig?.maxTokens ?? raw.maxTokens,
    temperature: raw.modelConfig?.temperature ?? raw.temperature,
    topP: raw.modelConfig?.topP ?? raw.topP,
    samplingMode: raw.modelConfig?.samplingMode ?? raw.samplingMode,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

// ==================== API ====================

export const llmConfigApi = {
  list: async (): Promise<{ data: LLMProvider[] }> => {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      return { data: [...getMockProviders()] };
    }

    const response = await collectorClient.get<any>(
      LLM_CONFIG_ENDPOINTS.PROVIDERS,
      { params: { pageSize: config.limitDataMax, page: 1 } },
    );
    // collectorClient.get() returns the JSON body directly (not axios response)
    // Backend returns paginated: { items: [...], total, page, pageSize }
    const body = response as any;
    const items: any[] = Array.isArray(body) ? body : (body?.items ?? []);
    return { data: items.map(transformProvider) };
  },

  get: async (id: string): Promise<{ data: LLMProvider }> => {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      const providers = getMockProviders();
      const provider = providers.find((p) => p.id === id) ?? providers[0];
      return { data: { ...provider } };
    }

    const response = await collectorClient.get<any>(
      LLM_CONFIG_ENDPOINTS.PROVIDER(id),
    );
    return { data: transformProvider(response as any) };
  },

  create: async (
    data: CreateLLMProviderRequest,
  ): Promise<{ data: LLMProvider }> => {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      const mock = getMockProviders()[0];
      const newProvider: LLMProvider = {
        ...mock,
        ...data,
        provider: (data.provider as LLMProvider["provider"]) ?? mock.provider,
        id: `provider-${Date.now()}`,
        enabled: data.enabled ?? true,
        isDefault: data.isDefault ?? false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      getMockProviders().push(newProvider);
      return { data: { ...newProvider } };
    }

    // Map frontend field names to backend DTO field names
    const backendData: Record<string, any> = {
      name: data.displayName || data.name,
      providerType: data.provider,
      modelId: data.modelId,
      apiKey: data.apiKey,
      baseUrl: data.apiEndpoint || undefined,
      isDefault: data.isDefault,
      temperature: data.temperature,
      maxTokens: data.maxTokens,
      topP: data.topP,
      samplingMode: data.samplingMode,
    };
    // Remove undefined keys
    Object.keys(backendData).forEach(
      (k) => backendData[k] === undefined && delete backendData[k],
    );

    const response = await collectorClient.post<any>(
      LLM_CONFIG_ENDPOINTS.PROVIDERS,
      backendData,
    );
    return { data: transformProvider(response as any) };
  },

  update: async (
    id: string,
    data: UpdateLLMProviderRequest,
  ): Promise<{ data: LLMProvider }> => {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      const providers = getMockProviders();
      const idx = providers.findIndex((p) => p.id === id);
      if (idx !== -1) {
        if (data.isDefault === true) {
          providers.forEach((p) => {
            p.isDefault = false;
          });
        }
        providers[idx] = {
          ...providers[idx],
          ...data,
          updatedAt: new Date().toISOString(),
        };
        return { data: { ...providers[idx] } };
      }
      return { data: { ...providers[0], ...data } };
    }

    // Map frontend field names to backend DTO field names
    const backendData: Record<string, any> = {};
    if (data.name !== undefined) backendData.name = data.name;
    if (data.displayName !== undefined) backendData.name = data.displayName; // displayName takes precedence
    if (data.modelId !== undefined) backendData.modelId = data.modelId;
    if (data.apiKey !== undefined) backendData.apiKey = data.apiKey;
    if (data.apiEndpoint !== undefined) backendData.baseUrl = data.apiEndpoint;
    if (data.temperature !== undefined)
      backendData.temperature = data.temperature;
    if (data.maxTokens !== undefined) backendData.maxTokens = data.maxTokens;
    if (data.topP !== undefined) backendData.topP = data.topP;
    if (data.samplingMode !== undefined) backendData.samplingMode = data.samplingMode;
    if (data.enabled !== undefined) backendData.isActive = data.enabled;
    // isDefault is NOT handled by PATCH — use /set-default endpoint instead

    const response = await collectorClient.patch<any>(
      LLM_CONFIG_ENDPOINTS.PROVIDER(id),
      backendData,
    );
    const updated = transformProvider(response as any);

    // If caller also wants to set as default, call the dedicated endpoint
    if (data.isDefault === true) {
      await collectorClient.post<any>(
        LLM_CONFIG_ENDPOINTS.PROVIDER_SET_DEFAULT(id),
      );
    }

    return { data: updated };
  },

  delete: async (id: string): Promise<void> => {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      return;
    }

    await collectorClient.delete(LLM_CONFIG_ENDPOINTS.PROVIDER(id));
  },

  setDefault: async (id: string): Promise<{ data: LLMProvider }> => {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      const providers = getMockProviders();
      providers.forEach((p) => {
        p.isDefault = p.id === id;
      });
      const provider = providers.find((p) => p.id === id) ?? providers[0];
      return { data: { ...provider } };
    }

    const response = await collectorClient.post<any>(
      LLM_CONFIG_ENDPOINTS.PROVIDER_SET_DEFAULT(id),
    );
    return { data: transformProvider(response as any) };
  },

  testConnection: async (
    id: string,
  ): Promise<{ success: boolean; message: string }> => {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      return { success: true, message: "Connection successful" };
    }

    const response = await collectorClient.post<{
      success: boolean;
      message: string;
    }>(LLM_CONFIG_ENDPOINTS.PROVIDER_TEST(id));
    const body = response as any;
    // Backend returns { valid, message }
    return {
      success: body?.success ?? body?.valid ?? false,
      message: body?.message || "Connection test completed",
    };
  },

  // Test a raw API key before saving a provider
  testKey: async (data: {
    providerType: string;
    apiKey: string;
    baseUrl?: string;
  }): Promise<{ success: boolean; message: string }> => {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      // Simulate basic format validation in mock mode
      const isLikelyValid =
        data.apiKey.length > 10 &&
        (data.providerType !== "anthropic" ||
          data.apiKey.startsWith("sk-ant")) &&
        (data.providerType !== "openai" || data.apiKey.startsWith("sk-")) &&
        (data.providerType !== "mistral" || data.apiKey.length > 20) &&
        (data.providerType !== "grok" || data.apiKey.length > 20) &&
        (data.providerType !== "kimi" ||
          data.apiKey.startsWith("sk-") ||
          data.apiKey.length > 20);
      return {
        success: isLikelyValid,
        message: isLikelyValid
          ? "API key is valid"
          : "API key format looks invalid",
      };
    }

    const response = await collectorClient.post<{
      valid: boolean;
      message: string;
    }>(LLM_CONFIG_ENDPOINTS.PROVIDER_TEST_KEY, data);
    const body = response as any;
    return {
      success: body?.success ?? body?.valid ?? false,
      message: body?.message || "Connection test completed",
    };
  },
};
