import { DomainError } from "@/shared/errors";
/**
 * ProviderType Value Object
 * Represents supported LLM provider types
 */

export enum ProviderTypeEnum {
  ANTHROPIC = "anthropic",
  CLAUDE = "claude", // Alias for anthropic
  OPENAI = "openai",
  GOOGLE = "google", // Alias for gemini
  GEMINI = "gemini",
  DEEPSEEK = "deepseek",
  QWEN = "qwen",
  OLLAMA = "ollama",
  MISTRAL = "mistral",
  GROK = "grok",
  KIMI = "kimi",
  ZIPU = "zhipu",
  MIMO = "mimo",
  OPENROUTER = "openrouter",
  GROQ = "groq",
  TOGETHER = "together",
  FIREWORKS = "fireworks",
  PERPLEXITY = "perplexity",
  NVIDIA = "nvidia",
  AZURE_OPENAI = "azure-openai",
  DEEPINFRA = "deepinfra",
  BEDROCK_MANTLE = "bedrock-mantle",
  CUSTOM = "custom",
}

/** Default AWS region for Amazon Bedrock Mantle when none is configured. */
const DEFAULT_BEDROCK_MANTLE_REGION = "us-east-1";

/** Region-aware Bedrock Mantle (OpenAI-compatible) base URL. */
export function bedrockMantleBaseUrl(
  region: string = process.env.BEDROCK_MANTLE_REGION ||
    DEFAULT_BEDROCK_MANTLE_REGION,
): string {
  return `https://bedrock-mantle.${region}.api.aws/v1`;
}

export class ProviderType {
  private constructor(private readonly value: ProviderTypeEnum) {
    Object.freeze(this);
  }

  static anthropic(): ProviderType {
    return new ProviderType(ProviderTypeEnum.ANTHROPIC);
  }

  static claude(): ProviderType {
    return new ProviderType(ProviderTypeEnum.ANTHROPIC); // Map claude to anthropic
  }

  static openai(): ProviderType {
    return new ProviderType(ProviderTypeEnum.OPENAI);
  }

  static google(): ProviderType {
    return new ProviderType(ProviderTypeEnum.GOOGLE);
  }

  static gemini(): ProviderType {
    return new ProviderType(ProviderTypeEnum.GOOGLE); // Map gemini to google
  }

  static deepseek(): ProviderType {
    return new ProviderType(ProviderTypeEnum.DEEPSEEK);
  }

  static qwen(): ProviderType {
    return new ProviderType(ProviderTypeEnum.QWEN);
  }

  static ollama(): ProviderType {
    return new ProviderType(ProviderTypeEnum.OLLAMA);
  }

  static mistral(): ProviderType {
    return new ProviderType(ProviderTypeEnum.MISTRAL);
  }

  static grok(): ProviderType {
    return new ProviderType(ProviderTypeEnum.GROK);
  }

  static kimi(): ProviderType {
    return new ProviderType(ProviderTypeEnum.KIMI);
  }

  static zhipu(): ProviderType {
    return new ProviderType(ProviderTypeEnum.ZIPU);
  }

  static mimo(): ProviderType {
    return new ProviderType(ProviderTypeEnum.MIMO);
  }

  static openrouter(): ProviderType {
    return new ProviderType(ProviderTypeEnum.OPENROUTER);
  }

  static groq(): ProviderType {
    return new ProviderType(ProviderTypeEnum.GROQ);
  }

  static together(): ProviderType {
    return new ProviderType(ProviderTypeEnum.TOGETHER);
  }

  static fireworks(): ProviderType {
    return new ProviderType(ProviderTypeEnum.FIREWORKS);
  }

  static perplexity(): ProviderType {
    return new ProviderType(ProviderTypeEnum.PERPLEXITY);
  }

  static nvidia(): ProviderType {
    return new ProviderType(ProviderTypeEnum.NVIDIA);
  }

  static azureOpenai(): ProviderType {
    return new ProviderType(ProviderTypeEnum.AZURE_OPENAI);
  }

  static deepinfra(): ProviderType {
    return new ProviderType(ProviderTypeEnum.DEEPINFRA);
  }

  static bedrockMantle(): ProviderType {
    return new ProviderType(ProviderTypeEnum.BEDROCK_MANTLE);
  }

  static custom(): ProviderType {
    return new ProviderType(ProviderTypeEnum.CUSTOM);
  }

  static fromString(value: string): ProviderType {
    const normalized = value.toLowerCase();
    const aliasMap: Record<string, ProviderTypeEnum> = {
      claude: ProviderTypeEnum.ANTHROPIC,
      anthropic: ProviderTypeEnum.ANTHROPIC,
      gemini: ProviderTypeEnum.GOOGLE,
      google: ProviderTypeEnum.GOOGLE,
      openai: ProviderTypeEnum.OPENAI,
      deepseek: ProviderTypeEnum.DEEPSEEK,
      qwen: ProviderTypeEnum.QWEN,
      ollama: ProviderTypeEnum.OLLAMA,
      mistral: ProviderTypeEnum.MISTRAL,
      grok: ProviderTypeEnum.GROK,
      kimi: ProviderTypeEnum.KIMI,
      zhipu: ProviderTypeEnum.ZIPU,
      mimo: ProviderTypeEnum.MIMO,
      openrouter: ProviderTypeEnum.OPENROUTER,
      groq: ProviderTypeEnum.GROQ,
      together: ProviderTypeEnum.TOGETHER,
      fireworks: ProviderTypeEnum.FIREWORKS,
      perplexity: ProviderTypeEnum.PERPLEXITY,
      nvidia: ProviderTypeEnum.NVIDIA,
      "azure-openai": ProviderTypeEnum.AZURE_OPENAI,
      deepinfra: ProviderTypeEnum.DEEPINFRA,
      "bedrock-mantle": ProviderTypeEnum.BEDROCK_MANTLE,
      custom: ProviderTypeEnum.CUSTOM,
    };

    const enumValue = aliasMap[normalized];
    if (!enumValue) {
      throw new DomainError(`Invalid provider type: ${value}`, "INVALID_PROVIDER_TYPE");
    }
    return new ProviderType(enumValue);
  }

  getValue(): ProviderTypeEnum {
    return this.value;
  }

  toString(): string {
    return this.value;
  }

  equals(other: ProviderType): boolean {
    return this.value === other.value;
  }

  getDefaultBaseUrl(): string {
    switch (this.value) {
      case ProviderTypeEnum.ANTHROPIC:
      case ProviderTypeEnum.CLAUDE:
        return "https://api.anthropic.com";
      case ProviderTypeEnum.OPENAI:
        return "https://api.openai.com/v1";
      case ProviderTypeEnum.GOOGLE:
      case ProviderTypeEnum.GEMINI:
        return "https://generativelanguage.googleapis.com";
      case ProviderTypeEnum.DEEPSEEK:
        return "https://api.deepseek.com";
      case ProviderTypeEnum.QWEN:
        return "https://dashscope.aliyuncs.com/compatible-mode/v1";
      case ProviderTypeEnum.OLLAMA:
        return "http://localhost:11434/v1";
      case ProviderTypeEnum.MISTRAL:
        return "https://api.mistral.ai/v1";
      case ProviderTypeEnum.GROK:
        return "https://api.x.ai/v1";
      case ProviderTypeEnum.KIMI:
        return "https://api.moonshot.cn/v1";
      case ProviderTypeEnum.ZIPU:
        return "https://open.bigmodel.cn/api/paas/v4";
      case ProviderTypeEnum.MIMO:
        return "https://platform.xiaomimimo.com/v1";
      case ProviderTypeEnum.OPENROUTER:
        return "https://openrouter.ai/api/v1";
      case ProviderTypeEnum.GROQ:
        return "https://api.groq.com/openai/v1";
      case ProviderTypeEnum.TOGETHER:
        return "https://api.together.xyz/v1";
      case ProviderTypeEnum.FIREWORKS:
        return "https://api.fireworks.ai/inference/v1";
      case ProviderTypeEnum.PERPLEXITY:
        return "https://api.perplexity.ai";
      case ProviderTypeEnum.NVIDIA:
        return "https://integrate.api.nvidia.com/v1";
      case ProviderTypeEnum.AZURE_OPENAI:
        return "https://YOUR-RESOURCE.openai.azure.com";
      case ProviderTypeEnum.DEEPINFRA:
        return "https://api.deepinfra.com/v1/openai";
      case ProviderTypeEnum.BEDROCK_MANTLE:
        // Region-aware OpenAI-compatible endpoint (Amazon Bedrock "Mantle").
        return bedrockMantleBaseUrl();
      case ProviderTypeEnum.CUSTOM:
      default:
        return "";
    }
  }

  getDefaultModels(): string[] {
    switch (this.value) {
      case ProviderTypeEnum.ANTHROPIC:
      case ProviderTypeEnum.CLAUDE:
        // Verified from https://docs.anthropic.com/en/docs/about-claude/models
        return [
          "claude-opus-4-6",
          "claude-opus-4-5",
          "claude-sonnet-4-6",
          "claude-sonnet-4-5",
          "claude-haiku-4-5",
          "claude-haiku-4-5-20251001",
        ];
      case ProviderTypeEnum.OPENAI:
        // Verified from platform.openai.com/docs/models (Mar 2026)
        return [
          "gpt-5",
          "gpt-4.1",
          "gpt-4.1-mini",
          "o4-mini",
          "o3",
          "gpt-4o",
          "gpt-3.5-turbo",
        ];
      case ProviderTypeEnum.GOOGLE:
      case ProviderTypeEnum.GEMINI:
        // Verified from https://ai.google.dev/gemini-api/docs/models
        return [
          "gemini-3.1-pro-preview",
          "gemini-3-pro-preview",
          "gemini-3-flash-preview",
          "gemini-3.1-flash-lite-preview",
          "gemini-2.5-pro",
          "gemini-2.5-flash",
          "gemini-2.5-flash-lite",
          "gemini-2.0-flash",
          "gemini-2.0-flash-lite",
          "gemini-1.5-pro",
          "gemini-1.5-flash",
          "gemini-1.5-flash-8b",
        ];
      case ProviderTypeEnum.DEEPSEEK:
        // Verified from api-docs.deepseek.com — only 2 real model IDs
        return [
          "deepseek-chat",
          "deepseek-reasoner",
        ];
      case ProviderTypeEnum.QWEN:
        // Verified from DashScope API — qwen3 series confirmed
        return [
          "qwen3-max",
          "qwen3-235b-a22b",
          "qwen3-32b",
          "qwen-max",
          "qwen-plus",
          "qwen-turbo",
          "qwen2.5-72b-instruct",
          "qwen2.5-32b-instruct",
        ];
      case ProviderTypeEnum.OLLAMA:
        return [
          "llama3.3:70b",
          "llama3.2",
          "llama3.1:8b",
          "mistral:7b",
          "codellama:13b",
          "phi3:medium",
        ];
      case ProviderTypeEnum.MISTRAL:
        return [
          "mistral-medium-2508",
          "mistral-large-2411",
          "mistral-small-2506",
          "codestral-2508",
          "devstral-small-2507",
          "ministral-3b-2410",
        ];
      case ProviderTypeEnum.GROK:
        return [
          "grok-4.20-0309-reasoning",
          "grok-4.20-0309-non-reasoning",
          "grok-4.20-multi-agent-0309",
          "grok-4-1-fast-reasoning",
          "grok-4-1-fast-non-reasoning",
          "grok-3",
        ];
      case ProviderTypeEnum.KIMI:
        return [
          "kimi-k2.6",
          "kimi-k2.5",
          "moonshot-v1-128k",
          "moonshot-v1-32k",
          "kimi-k2-thinking",
          "kimi-k2-turbo-preview",
        ];
      case ProviderTypeEnum.ZIPU:
        return [
          "glm-5.1",
          "glm-5",
          "glm-4.7",
          "glm-4.5",
          "glm-4.5-air",
          "glm-4-flash",
        ];
      case ProviderTypeEnum.MIMO:
        return [
          "mimo-v2-pro",
          "mimo-v2-flash",
          "mimo-v2-omni",
          "mimo-v2-tts",
          "mimo-7b",
          "mimo-vl-7b",
        ];
      case ProviderTypeEnum.OPENROUTER:
        return [
          "anthropic/claude-opus-4",
          "anthropic/claude-sonnet-4",
          "openai/gpt-4o",
          "openai/gpt-4.1",
          "google/gemini-2.5-pro",
          "google/gemini-2.5-flash",
          "deepseek/deepseek-chat",
          "meta-llama/llama-4-maverick",
        ];
      case ProviderTypeEnum.GROQ:
        return [
          "llama-3.3-70b-versatile",
          "llama-3.1-8b-instant",
          "moonshotai/kimi-k2-instruct",
        ];
      case ProviderTypeEnum.TOGETHER:
        return [
          "meta-llama/Llama-3.3-70B-Instruct-Turbo",
          "deepseek-ai/DeepSeek-V3",
          "Qwen/Qwen2.5-72B-Instruct-Turbo",
        ];
      case ProviderTypeEnum.FIREWORKS:
        return [
          "accounts/fireworks/models/llama-v3p3-70b-instruct",
          "accounts/fireworks/models/deepseek-v3",
          "accounts/fireworks/models/qwen2p5-72b-instruct",
        ];
      case ProviderTypeEnum.PERPLEXITY:
        return [
          "sonar-pro",
          "sonar",
          "sonar-reasoning-pro",
        ];
      case ProviderTypeEnum.NVIDIA:
        return [
          "meta/llama-3.3-70b-instruct",
          "nvidia/llama-3.3-nemotron-super-49b-v1",
          "deepseek-ai/deepseek-r1",
        ];
      case ProviderTypeEnum.AZURE_OPENAI:
        return [
          "gpt-4o",
          "gpt-4o-mini",
          "gpt-4.1",
        ];
      case ProviderTypeEnum.DEEPINFRA:
        return [
          "meta-llama/Llama-3.3-70B-Instruct",
          "deepseek-ai/DeepSeek-V3",
          "Qwen/Qwen2.5-72B-Instruct",
        ];
      case ProviderTypeEnum.BEDROCK_MANTLE:
        // Vendor-dotted Bedrock ids; per-region catalog varies (verify at enable time).
        return [
          "anthropic.claude-opus-4-1",
          "anthropic.claude-sonnet-4-5",
          "deepseek.v3-1",
          "qwen.qwen3-235b",
          "meta.llama3-3-70b-instruct",
          "amazon.nova-pro",
          "openai.gpt-oss-120b",
        ];
      case ProviderTypeEnum.CUSTOM:
      default:
        return [];
    }
  }

  getDisplayName(): string {
    switch (this.value) {
      case ProviderTypeEnum.ANTHROPIC:
      case ProviderTypeEnum.CLAUDE:
        return "Claude (Anthropic)";
      case ProviderTypeEnum.OPENAI:
        return "ChatGPT (OpenAI)";
      case ProviderTypeEnum.GOOGLE:
      case ProviderTypeEnum.GEMINI:
        return "Gemini (Google)";
      case ProviderTypeEnum.DEEPSEEK:
        return "DeepSeek";
      case ProviderTypeEnum.QWEN:
        return "Qwen (Alibaba)";
      case ProviderTypeEnum.OLLAMA:
        return "Ollama (Local)";
      case ProviderTypeEnum.MISTRAL:
        return "Mistral AI";
      case ProviderTypeEnum.GROK:
        return "Grok (xAI)";
      case ProviderTypeEnum.KIMI:
        return "Kimi (Moonshot)";
      case ProviderTypeEnum.ZIPU:
        return "GLM (Z.ai)";
      case ProviderTypeEnum.MIMO:
        return "MiMo (Xiaomi)";
      case ProviderTypeEnum.OPENROUTER:
        return "OpenRouter";
      case ProviderTypeEnum.GROQ:
        return "Groq";
      case ProviderTypeEnum.TOGETHER:
        return "Together AI";
      case ProviderTypeEnum.FIREWORKS:
        return "Fireworks AI";
      case ProviderTypeEnum.PERPLEXITY:
        return "Perplexity";
      case ProviderTypeEnum.NVIDIA:
        return "NVIDIA NIM";
      case ProviderTypeEnum.AZURE_OPENAI:
        return "Azure OpenAI";
      case ProviderTypeEnum.DEEPINFRA:
        return "DeepInfra";
      case ProviderTypeEnum.BEDROCK_MANTLE:
        return "Amazon Bedrock (Mantle)";
      case ProviderTypeEnum.CUSTOM:
        return "Custom Provider";
      default:
        return this.value;
    }
  }

  requiresBaseUrl(): boolean {
    return (
      this.value === ProviderTypeEnum.CUSTOM ||
      this.value === ProviderTypeEnum.OLLAMA
    );
  }
}
