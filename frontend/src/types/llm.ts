/**
 * LLM Types
 * TASK-11: Frontend types for BYOLLM AI Insights module
 */

// ==================== ENUMS ====================

export type ProviderType =
  | "anthropic"
  | "claude" // Alias for anthropic
  | "openai"
  | "google" // Alias for gemini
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

export const PROVIDER_TYPES: Record<
  ProviderType,
  { label: string; icon: string; color: string; description: string }
> = {
  anthropic: {
    label: "Claude (Anthropic)",
    icon: "simple-icons:anthropic",
    color: "#D97757",
    description: "Anthropic's Claude models",
  },
  claude: {
    label: "Claude (Anthropic)",
    icon: "simple-icons:anthropic",
    color: "#D97757",
    description: "Anthropic's Claude models",
  },
  openai: {
    label: "ChatGPT (OpenAI)",
    icon: "simple-icons:openai",
    color: "#10a37f",
    description: "OpenAI's GPT models",
  },
  google: {
    label: "Gemini (Google)",
    icon: "simple-icons:google",
    color: "#4285F4",
    description: "Google's Gemini models",
  },
  gemini: {
    label: "Gemini (Google)",
    icon: "simple-icons:google",
    color: "#4285F4",
    description: "Google's Gemini models",
  },
  deepseek: {
    label: "DeepSeek",
    icon: "simple-icons:deepseek",
    color: "#4D6BFE",
    description: "DeepSeek AI models",
  },
  qwen: {
    label: "Qwen (Alibaba)",
    icon: "simple-icons:qwen",
    color: "#FF6A00",
    description: "Alibaba's Qwen models",
  },
  ollama: {
    label: "Ollama (Local)",
    icon: "simple-icons:ollama",
    color: "#8b5cf6",
    description: "Local Ollama deployment",
  },
  mistral: {
    label: "Mistral AI",
    icon: "simple-icons:mistralai",
    color: "#F70000",
    description: "Mistral AI foundation models",
  },
  grok: {
    label: "Grok (xAI)",
    icon: "logos:grok-icon",
    color: "#000000",
    description: "xAI's Grok models",
  },
  kimi: {
    label: "Kimi (Moonshot)",
    icon: "simple-icons:moonshotai",
    color: "#6C5CE7",
    description: "Moonshot AI's Kimi models",
  },
  zhipu: {
    label: "GLM (Z.ai)",
    icon: "custom:zai",
    color: "#3B82F6",
    description: "Z.ai (formerly Zhipu) GLM models",
  },
  mimo: {
    label: "MiMo (Xiaomi)",
    icon: "custom:mimo",
    color: "#FF6900",
    description: "Xiaomi's MiMo models",
  },
  openrouter: {
    label: "OpenRouter",
    icon: "carbon:flow",
    color: "#6467F2",
    description: "OpenRouter multi-model aggregator",
  },
  groq: {
    label: "Groq",
    icon: "carbon:flash",
    color: "#F55036",
    description: "Groq LPU fast inference",
  },
  together: {
    label: "Together AI",
    icon: "carbon:group",
    color: "#0F6FFF",
    description: "Together AI open-model inference",
  },
  fireworks: {
    label: "Fireworks AI",
    icon: "carbon:fire",
    color: "#6720FF",
    description: "Fireworks AI open-model inference",
  },
  perplexity: {
    label: "Perplexity",
    icon: "simple-icons:perplexity",
    color: "#20808D",
    description: "Perplexity Sonar online models",
  },
  nvidia: {
    label: "NVIDIA NIM",
    icon: "simple-icons:nvidia",
    color: "#76B900",
    description: "NVIDIA NIM hosted models",
  },
  "azure-openai": {
    label: "Azure OpenAI",
    icon: "simple-icons:microsoftazure",
    color: "#0078D4",
    description: "Azure-hosted OpenAI deployments",
  },
  deepinfra: {
    label: "DeepInfra",
    icon: "carbon:bare-metal-server",
    color: "#4F46E5",
    description: "DeepInfra open-model inference",
  },
  "bedrock-mantle": {
    label: "Amazon Bedrock (Mantle)",
    icon: "logos:aws",
    color: "#FF9900",
    description: "Amazon Bedrock Mantle (OpenAI-compatible) inference",
  },
  custom: {
    label: "Custom Provider",
    icon: "mdi:cog",
    color: "#64748b",
    description: "OpenAI-compatible custom provider",
  },
};

// ContextType union + CONTEXT_TYPES metadata map are now derived from the
// modular AI-context registry (single source of truth). See
// `@/constants/ai-contexts`. Re-exported here so existing import paths keep working.
import type { ContextType } from "@/constants/ai-contexts";
export type { ContextType };
export { CONTEXT_TYPES } from "@/constants/ai-contexts";

export type InsightType =
  | "chronology"
  | "prediction"
  | "recommendation"
  | "root-cause"
  | "pattern";

export const INSIGHT_TYPES: Record<
  InsightType,
  { label: string; icon: string; description: string }
> = {
  chronology: {
    label: "Incident Chronology",
    icon: "mdi:timeline",
    description: "Timeline of events and incident narrative",
  },
  prediction: {
    label: "Predictive Analysis",
    icon: "mdi:crystal-ball",
    description: "Predict potential issues based on patterns",
  },
  recommendation: {
    label: "Recommendations",
    icon: "mdi:lightbulb",
    description: "Actionable recommendations to improve health",
  },
  "root-cause": {
    label: "Root Cause Analysis",
    icon: "mdi:magnify",
    description: "Identify the primary source of issues",
  },
  pattern: {
    label: "Pattern Detection",
    icon: "mdi:chart-scatter-plot",
    description: "Identify patterns and anomalies",
  },
};

// ==================== CORE TYPES ====================

/**
 * LLM Provider configuration
 */
export interface LLMProvider {
  id: string;
  organizationId: string;
  name: string;
  providerType: ProviderType;
  apiKeyHint: string;
  modelId: string;
  baseUrl?: string;
  modelConfig: ModelConfig;
  isDefault: boolean;
  isActive: boolean;
  usageCount: number;
  lastUsedAt?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Model configuration
 */
export type SamplingMode = "temperature" | "top_p" | "auto";

export interface ModelConfig {
  temperature: number;
  maxTokens: number;
  topP: number;
  samplingMode: SamplingMode;
}

/**
 * Chat message
 */
export interface ChatMessage {
  id: string;
  role: "system" | "user" | "assistant";
  content: string;
  tokensUsed?: number;
  modelId?: string;
  latencyMs?: number;
  createdAt: string;
  isError?: boolean;
  /** Image attachments sent with this user message (preview data URLs for display) */
  attachments?: Array<{ name: string; mediaType: string; preview: string }>;
}

/**
 * Conversation summary
 */
export interface Conversation {
  id: string;
  title?: string;
  contextType: ContextType;
  contextId?: string;
  messageCount: number;
  totalTokensUsed: number;
  lastMessageAt?: string;
  isArchived: boolean;
  createdAt: string;
}

/**
 * Conversation with messages
 */
export interface ConversationDetail extends Conversation {
  messages: ChatMessage[];
}

/**
 * AI-generated insight
 */
export interface Insight {
  insightType: InsightType;
  contextType: ContextType;
  timeRange: {
    from: string;
    to: string;
  };
  content: string;
  modelId: string;
  usage?: TokenUsage;
  latencyMs: number;
  generatedAt: string;
}

/**
 * Token usage information
 */
export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

// ==================== REQUEST TYPES ====================

/**
 * Create LLM Provider request
 */
export interface CreateLLMProviderRequest {
  name: string;
  providerType: ProviderType;
  apiKey: string;
  modelId: string;
  baseUrl?: string;
  temperature?: number;
  maxTokens?: number;
  topP?: number;
  samplingMode?: SamplingMode;
  isDefault?: boolean;
}

/**
 * Update LLM Provider request
 */
export interface UpdateLLMProviderRequest {
  name?: string;
  apiKey?: string;
  modelId?: string;
  baseUrl?: string;
  temperature?: number;
  maxTokens?: number;
  topP?: number;
  samplingMode?: SamplingMode;
  isActive?: boolean;
}

/**
 * File attachment for a chat message
 */
export interface SendMessageAttachment {
  /** MIME type, e.g. "image/jpeg" */
  mediaType: string;
  /** Base64-encoded file data (no data-URL prefix) */
  data: string;
  name: string;
}

/**
 * Send message request
 */
export interface SendMessageRequest {
  message: string;
  conversationId?: string;
  providerId?: string;
  contextType: ContextType;
  /**
   * Multiple tagged contexts to fan the question out across several
   * materialized views. When present + non-empty, the backend collects each
   * context in parallel. Omitted → single auto-detected `contextType`.
   */
  contextTypes?: ContextType[];
  contextId?: string;
  /** ISO 8601 — start of time range for context queries (defaults to 1h ago on backend) */
  timeFrom?: string;
  /** ISO 8601 — end of time range for context queries (defaults to now on backend) */
  timeTo?: string;
  metadata?: Record<string, unknown>;
  attachments?: SendMessageAttachment[];
}

/**
 * Generate insight request
 */
export interface GenerateInsightRequest {
  insightType: InsightType;
  contextType: ContextType;
  contextId?: string;
  providerId?: string;
  timeFrom?: string;
  timeTo?: string;
  additionalContext?: Record<string, unknown>;
}

/**
 * List providers query
 */
export interface ListLLMProvidersQuery {
  page?: number;
  pageSize?: number;
  isActive?: boolean;
  providerType?: ProviderType;
}

/**
 * List conversations query
 */
export interface ListConversationsQuery {
  page?: number;
  pageSize?: number;
  contextType?: ContextType;
  isArchived?: boolean;
  search?: string;
}

// ==================== RESPONSE TYPES ====================

/**
 * Send message response
 */
export interface SendMessageResponse {
  conversationId: string;
  message: ChatMessage;
  usage?: TokenUsage;
}

/**
 * Paginated providers response
 */
export interface PaginatedProviders {
  items: LLMProvider[];
  total: number;
  page: number;
  pageSize: number;
}

/**
 * Paginated conversations response
 */
export interface PaginatedConversations {
  items: Conversation[];
  total: number;
  page: number;
  pageSize: number;
}

/**
 * API key validation response
 */
export interface ValidateApiKeyResponse {
  valid: boolean;
  message: string;
}

// ==================== DEFAULT MODELS ====================

export const DEFAULT_MODELS: Record<
  ProviderType,
  { id: string; name: string }[]
> = {
  anthropic: [
    // ── Current lineup — MUST match backend seed 01-anthropic.seed.ts ───
    { id: "claude-fable-5-1", name: "Claude Fable 5.1" },
    { id: "claude-opus-5-5", name: "Claude Opus 5.5" },
    { id: "claude-opus-5", name: "Claude Opus 5" },
    { id: "claude-sonnet-5", name: "Claude Sonnet 5" },
    { id: "claude-fable-5", name: "Claude Fable 5" },
    { id: "claude-mythos-preview", name: "Claude Mythos (Preview)" },
    { id: "claude-opus-4-8", name: "Claude Opus 4.8" }, // seed default
    { id: "claude-opus-4-7", name: "Claude Opus 4.7" },
    { id: "claude-opus-4-6", name: "Claude Opus 4.6" },
    { id: "claude-sonnet-4-6", name: "Claude Sonnet 4.6" },
    { id: "claude-haiku-4-5", name: "Claude Haiku 4.5" },
    // ── Legacy (kept for back-compat; not featured) ─────────────────────
    { id: "claude-fable-1", name: "Claude Fable 1" },
  ],
  claude: [
    // ── Current lineup — MUST match backend seed 01-anthropic.seed.ts ───
    { id: "claude-fable-5-1", name: "Claude Fable 5.1" },
    { id: "claude-opus-5-5", name: "Claude Opus 5.5" },
    { id: "claude-opus-5", name: "Claude Opus 5" },
    { id: "claude-sonnet-5", name: "Claude Sonnet 5" },
    { id: "claude-fable-5", name: "Claude Fable 5" },
    { id: "claude-mythos-preview", name: "Claude Mythos (Preview)" },
    { id: "claude-opus-4-8", name: "Claude Opus 4.8" }, // seed default
    { id: "claude-sonnet-4-6", name: "Claude Sonnet 4.6" },
    { id: "claude-haiku-4-5", name: "Claude Haiku 4.5" },
    // ── Archived ────────────────────────────────────────────────────────
    // { id: "claude-opus-4-7", name: "Claude Opus 4.7" },
    // { id: "claude-opus-4-7-fast", name: "Claude Opus 4.7 Fast" },
    // { id: "claude-opus-4-6", name: "Claude Opus 4.6" },
    // { id: "claude-haiku-4-6", name: "Claude Haiku 4.6" },
    // { id: "claude-opus-4-5", name: "Claude Opus 4.5" },
    // { id: "claude-sonnet-4-5-20250929", name: "Claude Sonnet 4.5" },
    // { id: "claude-haiku-4-5-20251001", name: "Claude Haiku 4.5 (Oct 2025)" },
  ],
  openai: [
    // ── matches backend seed 03-openai ──
    { id: "gpt-6-astra", name: "GPT-6 Astra" },
    { id: "gpt-6-sol", name: "GPT-6 Sol" },
    { id: "gpt-6-luna", name: "GPT-6 Luna" },
    { id: "gpt-5.6-sol", name: "GPT-5.6 Sol" },
    { id: "gpt-5.6-terra", name: "GPT-5.6 Terra" },
    { id: "gpt-5.6-luna", name: "GPT-5.6 Luna" },
    { id: "gpt-5.6", name: "GPT-5.6" },
    { id: "gpt-5.5", name: "GPT-5.5" },
    { id: "gpt-5.4-pro", name: "GPT-5.4 Pro" },
    { id: "gpt-5.4", name: "GPT-5.4" },
    { id: "gpt-5.4-mini", name: "GPT-5.4 Mini" },
    { id: "gpt-5.4-nano", name: "GPT-5.4 Nano" },
    { id: "gpt-5", name: "GPT-5" },
    { id: "gpt-4.1", name: "GPT-4.1" },
    { id: "gpt-4.1-mini", name: "GPT-4.1 Mini" },
    { id: "o3", name: "o3" },
    { id: "o4-mini", name: "o4 Mini" },
  ],
  google: [
    // ── matches backend seed 02-google ──
    { id: "gemini-3.8-flash", name: "Gemini 3.8 Flash" },
    { id: "gemini-3.7-flash", name: "Gemini 3.7 Flash" },
    { id: "gemini-3.6-flash", name: "Gemini 3.6 Flash" },
    { id: "gemini-3.5-flash", name: "Gemini 3.5 Flash" },
    { id: "gemini-3.5-flash-lite", name: "Gemini 3.5 Flash-Lite" },
    { id: "gemini-3.1-pro-preview", name: "Gemini 3.1 Pro Preview" },
    { id: "gemini-3.1-flash-lite", name: "Gemini 3.1 Flash-Lite" },
    { id: "gemini-3-flash-preview", name: "Gemini 3 Flash Preview" },
    { id: "gemini-2.5-pro", name: "Gemini 2.5 Pro" },
    { id: "gemini-2.5-flash", name: "Gemini 2.5 Flash" },
    { id: "gemini-2.5-flash-lite", name: "Gemini 2.5 Flash-Lite" },
    { id: "gemini-1.5-pro", name: "Gemini 1.5 Pro" },
    { id: "gemini-1.5-flash", name: "Gemini 1.5 Flash" },
  ],
  gemini: [
    // ── matches backend seed 02-google ──
    { id: "gemini-3.8-flash", name: "Gemini 3.8 Flash" },
    { id: "gemini-3.7-flash", name: "Gemini 3.7 Flash" },
    { id: "gemini-3.6-flash", name: "Gemini 3.6 Flash" },
    { id: "gemini-3.5-flash", name: "Gemini 3.5 Flash" },
    { id: "gemini-3.5-flash-lite", name: "Gemini 3.5 Flash-Lite" },
    { id: "gemini-3.1-pro-preview", name: "Gemini 3.1 Pro Preview" },
    { id: "gemini-3.1-flash-lite", name: "Gemini 3.1 Flash-Lite" },
    { id: "gemini-3-flash-preview", name: "Gemini 3 Flash Preview" },
    { id: "gemini-2.5-pro", name: "Gemini 2.5 Pro" },
    { id: "gemini-2.5-flash", name: "Gemini 2.5 Flash" },
    { id: "gemini-2.5-flash-lite", name: "Gemini 2.5 Flash-Lite" },
    { id: "gemini-1.5-pro", name: "Gemini 1.5 Pro" },
    { id: "gemini-1.5-flash", name: "Gemini 1.5 Flash" },
  ],
  deepseek: [
    // ── matches backend seed 04-deepseek ──
    { id: "deepseek-flash", name: "DeepSeek V4.1 Flash" },
    { id: "deepseek-v4-pro", name: "DeepSeek V4 Pro" },
    { id: "deepseek-v4-flash", name: "DeepSeek V4 Flash" },
  ],
  qwen: [
    // ── matches backend seed 05-qwen ──
    { id: "qwen3.8-max", name: "Qwen3.8 Max" },
    { id: "qwen3.8-flash", name: "Qwen3.8 Flash" },
    { id: "qwen3.7-max", name: "Qwen3.7 Max" },
    { id: "qwen3.7-max-preview", name: "Qwen3.7 Max Preview" },
    { id: "qwen3.6-max-preview", name: "Qwen3.6 Max Preview" },
    { id: "qwen3-max", name: "Qwen3 Max" },
    { id: "qwen3.6-plus", name: "Qwen3.6 Plus" },
    { id: "qwen3.6-flash", name: "Qwen3.6 Flash" },
    { id: "qwen3.6-35b-a3b", name: "Qwen3.6 35B A3B" },
    { id: "qwen3.6-27b", name: "Qwen3.6 27B" },
    { id: "qwen3.5-plus", name: "Qwen3.5 Plus" },
    { id: "qwen3.5-9b", name: "Qwen3.5 9B" },
    { id: "qwen3.5-35b-a3b", name: "Qwen3.5 35B A3B" },
    { id: "qwen3.5-27b", name: "Qwen3.5 27B" },
    { id: "qwen3.5-122b-a10b", name: "Qwen3.5 122B A10B" },
    { id: "qwen3.7-plus", name: "Qwen3.7 Plus" },
    { id: "qwen3.7-flash", name: "Qwen3.7 Flash" },
    { id: "qwen3.6-122b-a10b", name: "Qwen3.6 122B A10B" },
  ],
  ollama: [
    // ── matches backend seed 06-ollama ──
    { id: "qwen3.8:27b", name: "Qwen3.8 27B" },
    { id: "qwen3.6:27b", name: "Qwen3.6 27B" },
    { id: "qwen3.5:27b", name: "Qwen3.5 27B" },
    { id: "qwen3:32b", name: "Qwen3 32B" },
    { id: "llama4:maverick", name: "Llama 4 Maverick" },
    { id: "llama4:scout", name: "Llama 4 Scout" },
    { id: "llama3.3:70b", name: "Llama 3.3 70B" },
    { id: "gpt-oss:20b", name: "gpt-oss 20B" },
    { id: "gemma4:26b", name: "Gemma 4 26B" },
    { id: "gemma4:12b", name: "Gemma 4 12B" },
    { id: "gemma3:27b", name: "Gemma 3 27B" },
    { id: "deepseek-r1:70b", name: "DeepSeek R1 70B" },
    { id: "deepseek-r1:32b", name: "DeepSeek R1 32B" },
    { id: "phi4:14b", name: "Phi-4 14B" },
    { id: "mistral-small:24b", name: "Mistral Small 24B" },
    { id: "granite4:3b", name: "Granite 4 3B" },
  ],
  mistral: [
    // ── matches backend seed 07-mistral ──
    { id: "mistral-medium-2604", name: "Mistral Medium 3.5" },
    { id: "mistral-small-2603", name: "Mistral Small 4" },
    { id: "mistral-large-2512", name: "Mistral Large 3" },
    { id: "codestral-2508", name: "Mistral Codestral (25.08)" },
    { id: "ministral-14b-2512", name: "Mistral Ministral 3 14B" },
    { id: "ministral-8b-2512", name: "Mistral Ministral 3 8B" },
    { id: "ministral-3b-2512", name: "Mistral Ministral 3 3B" },
    { id: "mistral-large-2601", name: "Mistral Large 3.1" },
    { id: "mistral-small-2606", name: "Mistral Small 4.1" },
    { id: "codestral-2512", name: "Mistral Codestral 3" },
  ],
  grok: [
    // ── matches backend seed 08-grok ──
    { id: "grok-4.7", name: "Grok 4.7" },
    { id: "grok-4.6", name: "Grok 4.6" },
    { id: "grok-4.5", name: "Grok 4.5" },
    { id: "grok-4.3", name: "Grok 4.3" },
    { id: "grok-4.20-multi-agent-0309", name: "Grok 4.20 Multi-Agent" },
    { id: "grok-4.20-0309-reasoning", name: "Grok 4.20 Reasoning" },
    { id: "grok-4.20-0309-non-reasoning", name: "Grok 4.20 Non-Reasoning" },
    { id: "grok-build-0.1", name: "Grok Build 0.1" },
    { id: "grok-4-1-fast-reasoning", name: "Grok 4.1 Fast Reasoning" },
    { id: "grok-4-1-fast-non-reasoning", name: "Grok 4.1 Fast Non-Reasoning" },
    { id: "grok-3", name: "Grok 3" },
    { id: "grok-3-mini", name: "Grok 3 Mini" },
    { id: "grok-2", name: "Grok 2" },
    { id: "grok-2-mini", name: "Grok 2 Mini" },
  ],
  kimi: [
    // ── matches backend seed 09-kimi ──
    { id: "kimi-k3", name: "Kimi K3" },
    { id: "kimi-k2.7-code", name: "Kimi K2.7 Code" },
    { id: "kimi-k2.7-code-highspeed", name: "Kimi K2.7 Code Highspeed" },
    { id: "kimi-k2.6", name: "Kimi K2.6" },
  ],
  zhipu: [
    // ── matches backend seed 10-zhipu ──
    { id: "glm-5.3", name: "GLM-5.3" },
    { id: "glm-5.3-flashx", name: "GLM-5.3 FlashX" },
    { id: "glm-5.3-flash", name: "GLM-5.3 Flash" },
    { id: "glm-5.2", name: "GLM-5.2" },
    { id: "glm-5.1", name: "GLM-5.1" },
    { id: "glm-5-turbo", name: "GLM-5 Turbo" },
    { id: "glm-5", name: "GLM-5" },
    { id: "glm-4.7-flashx", name: "GLM-4.7 FlashX" },
    { id: "glm-4.7-flash", name: "GLM-4.7 Flash" },
    { id: "glm-4.7", name: "GLM-4.7" },
    { id: "glm-4.6", name: "GLM-4.6" },
    { id: "glm-4.5", name: "GLM-4.5" },
    { id: "glm-4.5-air", name: "GLM-4.5 Air" },
    { id: "glm-4-flash", name: "GLM-4 Flash" },
    { id: "glm-4", name: "GLM-4" },
    { id: "glm-5.2-flash", name: "GLM-5.2 Flash" },
    { id: "glm-5.1-air", name: "GLM-5.1 Air" },
  ],
  mimo: [
    // ── matches backend seed 11-mimo ──
    { id: "mimo-v2.6-pro", name: "MiMo-V2.6 Pro" },
    { id: "mimo-v2.6-pro-ultraspeed", name: "MiMo-V2.6 Pro UltraSpeed" },
    { id: "mimo-v2.5-pro", name: "MiMo-V2.5 Pro" },
    { id: "mimo-v2.5", name: "MiMo-V2.5" },
    { id: "mimo-v2-omni", name: "MiMo-V2-Omni" },
    { id: "mimo-v2-pro", name: "MiMo-V2-Pro" },
    { id: "mimo-v2-flash", name: "MiMo-V2-Flash" },
    { id: "mimo-v2-tts", name: "MiMo-V2-TTS" },
    { id: "mimo-7b", name: "MiMo-7B" },
    { id: "mimo-vl-7b", name: "MiMo-VL-7B" },
    { id: "mimo-v2.5-lite", name: "MiMo-V2.5 Lite" },
    { id: "mimo-7b-0321", name: "MiMo-7B-0321" },
    { id: "mimo-v2.6", name: "MiMo-V2.6" },
    { id: "mimo-v2.6-flash", name: "MiMo-V2.6 Flash" },
    { id: "mimo-v2.6-lite", name: "MiMo-V2.6 Lite" },
  ],
  openrouter: [
    // ── Current generation (2026-08) — OpenRouter vendor/model format ────
    { id: "anthropic/claude-opus-5-5", name: "OR Claude Opus 5.5" },
    { id: "anthropic/claude-opus-4-8", name: "OR Claude Opus 4.8" },
    { id: "anthropic/claude-sonnet-4-7", name: "OR Claude Sonnet 4.7" },
    { id: "openai/gpt-5.6-pro", name: "OR GPT-5.6 Pro" },
    { id: "openai/gpt-5.5-pro", name: "OR GPT-5.5 Pro" },
    { id: "google/gemini-3.6-pro-preview", name: "OR Gemini 3.6 Pro" },
    { id: "google/gemini-3.6-flash", name: "OR Gemini 3.6 Flash" },
    { id: "deepseek/deepseek-v4.1-pro", name: "OR DeepSeek V4.1 Pro" },
    { id: "deepseek/deepseek-v4-flash", name: "OR DeepSeek V4 Flash" },
    { id: "qwen/qwen3.7-max-preview", name: "OR Qwen3.7 Max" },
    { id: "zhipu/glm-5.3", name: "OR GLM-5.3" },
    { id: "x-ai/grok-4.20-0309", name: "OR Grok 4.20" },
    { id: "moonshotai/kimi-k2.6", name: "OR Kimi K2.6" },
    { id: "meta-llama/llama-4-maverick", name: "OR Llama 4 Maverick" },
    { id: "mistralai/mistral-medium-2508", name: "OR Mistral Medium 3.1" },
    // ── Archived ────────────────────────────────────────────────────────
    // { id: "openai/gpt-4o", name: "OpenRouter GPT-4o" },
    // { id: "anthropic/claude-sonnet-4", name: "OpenRouter Claude Sonnet 4" },
    // { id: "google/gemini-2.5-pro", name: "OpenRouter Gemini 2.5 Pro" },
  ],
  groq: [
    { id: "llama-3.3-70b-versatile", name: "Groq Llama 3.3 70B Versatile" },
    { id: "llama-3.1-8b-instant", name: "Groq Llama 3.1 8B Instant" },
    { id: "moonshotai/kimi-k2-instruct", name: "Groq Kimi K2 Instruct" },
  ],
  together: [
    { id: "meta-llama/Llama-3.3-70B-Instruct-Turbo", name: "Together Llama 3.3 70B Turbo" },
    { id: "deepseek-ai/DeepSeek-V3", name: "Together DeepSeek V3" },
    { id: "Qwen/Qwen2.5-72B-Instruct-Turbo", name: "Together Qwen2.5 72B Turbo" },
  ],
  fireworks: [
    { id: "accounts/fireworks/models/llama-v3p3-70b-instruct", name: "Fireworks Llama 3.3 70B Instruct" },
    { id: "accounts/fireworks/models/deepseek-v3", name: "Fireworks DeepSeek V3" },
    { id: "accounts/fireworks/models/qwen2p5-72b-instruct", name: "Fireworks Qwen2.5 72B Instruct" },
  ],
  perplexity: [
    { id: "sonar-pro", name: "Perplexity Sonar Pro" },
    { id: "sonar", name: "Perplexity Sonar" },
    { id: "sonar-reasoning-pro", name: "Perplexity Sonar Reasoning Pro" },
  ],
  nvidia: [
    { id: "meta/llama-3.3-70b-instruct", name: "NVIDIA Llama 3.3 70B Instruct" },
    { id: "nvidia/llama-3.3-nemotron-super-49b-v1", name: "NVIDIA Nemotron Super 49B" },
    { id: "deepseek-ai/deepseek-r1", name: "NVIDIA DeepSeek R1" },
  ],
  "azure-openai": [
    { id: "gpt-4o", name: "Azure OpenAI GPT-4o" },
    { id: "gpt-4o-mini", name: "Azure OpenAI GPT-4o Mini" },
    { id: "gpt-4.1", name: "Azure OpenAI GPT-4.1" },
  ],
  deepinfra: [
    { id: "meta-llama/Llama-3.3-70B-Instruct", name: "DeepInfra Llama 3.3 70B Instruct" },
    { id: "deepseek-ai/DeepSeek-V3", name: "DeepInfra DeepSeek V3" },
    { id: "Qwen/Qwen2.5-72B-Instruct", name: "DeepInfra Qwen2.5 72B Instruct" },
  ],
  "bedrock-mantle": [
    { id: "anthropic.claude-opus-5-5", name: "Bedrock Claude Opus 5.5" },
    { id: "deepseek.v3-2", name: "Bedrock DeepSeek V3.2" },
    { id: "openai.gpt-oss-120b", name: "Bedrock GPT-OSS 120B" },
  ],
  custom: [],
};

// ==================== STREAMING TYPES ====================

/**
 * SSE event types for streaming
 */
export type StreamEventType = "start" | "chunk" | "end" | "error";

export interface StreamStartEvent {
  type: "start";
  conversationId: string;
}

export interface StreamChunkEvent {
  type: "chunk";
  content: string;
}

export interface StreamEndEvent {
  type: "end";
  messageId: string;
  latencyMs: number;
}

export interface StreamErrorEvent {
  type: "error";
  message: string;
}

export type StreamEvent =
  | StreamStartEvent
  | StreamChunkEvent
  | StreamEndEvent
  | StreamErrorEvent;
