# LLM Module

The `llm` module provides AI-powered chat and insight capabilities for TelemetryFlow. It enables contextual conversations about observability data, LLM-backed analysis of anomalies, predictions, and cost data, and real-time streaming responses via Server-Sent Events (SSE).

## Table of Contents

- [Architecture Overview](#architecture-overview)
- [Domain Model](#domain-model)
- [LLM Adapters](#llm-adapters)
- [Context Injection](#context-injection)
- [Streaming via SSE](#streaming-via-sse)
- [Rate Limiting](#rate-limiting)
- [Encryption](#encryption)
- [API Endpoints](#api-endpoints)
- [Database Schema](#database-schema)
- [ClickHouse Usage Analytics](#clickhouse-usage-analytics)
- [Configuration](#configuration)
- [Model Configuration](#model-configuration)
- [Permissions (RBAC)](#permissions-rbac)
- [Error Handling](#error-handling)
- [Testing](#testing)
- [Adding a New Provider](#adding-a-new-provider)

---

## Architecture Overview

```mermaid
graph TB
    subgraph LLMModule
        CHAT[ChatController]
        INS[InsightsController]
        PROV[LLMProvidersController]

        SVC_PROMPT[PromptBuilderService]
        SVC_CTX[ContextCollectorService]
        SVC_INSIGHT[InsightGeneratorService]
        SVC_ENC[LLMEncryptionService]

        FACTORY[LLMAdapterFactory]
        ADAPTERS[ClaudeAdapter | OpenAIAdapter | GeminiAdapter | DeepSeekAdapter | Qwen | Ollama | Custom]

        DOM_CONV[Conversation aggregate]
        DOM_PROV[LLMProvider aggregate]

        REPO_CONV[ConversationRepository]
        REPO_PROV[LLMProviderRepository]
    end

    PG[(PostgreSQL)]
    CH[(ClickHouse llm_usage)]
    AI_MOD[AIIntelligenceModule]
    ANTHROPIC[Anthropic API]
    OPENAI[OpenAI API]
    GOOGLE[Gemini API]
    CUSTOM[Custom / Ollama]

    CHAT -->|builds prompt| SVC_PROMPT
    CHAT -->|collects context| SVC_CTX
    CHAT -->|sends to LLM| FACTORY
    FACTORY --> ADAPTERS
    ADAPTERS --> ANTHROPIC
    ADAPTERS --> OPENAI
    ADAPTERS --> GOOGLE
    ADAPTERS --> CUSTOM

    INS --> SVC_INSIGHT
    SVC_INSIGHT --> SVC_CTX
    SVC_INSIGHT --> FACTORY

    AI_MOD -->|LLM analysis requests| INS

    REPO_CONV --> PG
    REPO_PROV --> PG
    FACTORY -->|usage metrics| CH
```

---

## Domain Model

### LLMProvider Aggregate

Represents a configured AI provider for an organization.

```mermaid
classDiagram
    class LLMProvider {
        +id: LLMProviderId
        +organizationId: string
        +name: string
        +providerType: ProviderType
        +encryptedApiKey: EncryptedApiKey
        +modelId: string
        +modelConfig: ModelConfig
        +isDefault: boolean
        +isActive: boolean
        +usageCount: number
        +create(params)
        +updateName(name)
        +updateApiKey(key)
        +updateModel(modelId)
        +updateModelConfig(config)
        +activate()
        +deactivate()
        +setAsDefault()
        +recordUsage()
    }

    class ModelConfig {
        +temperature: number
        +maxTokens: number
        +topP: number
        +frequencyPenalty: number
        +presencePenalty: number
        +systemPrompt: string
        +samplingMode: SamplingMode
        +create(params)
        +toJSON()
    }

    class EncryptedApiKey {
        +getValue() string
        +getHint() string
        +generateHint(raw)
    }

    LLMProvider "1" --> "1" ModelConfig
    LLMProvider "1" --> "1" EncryptedApiKey
```

### Conversation Aggregate

Represents a chat session between a user and an LLM, scoped to an observability context.

```mermaid
classDiagram
    class Conversation {
        +id: ConversationId
        +organizationId: string
        +userId: string
        +providerId: string
        +contextType: ContextType
        +contextId: string
        +messages: Message[]
        +messageCount: number
        +totalTokensUsed: number
        +isArchived: boolean
        +create(params)
        +addMessage(role, content, options)
        +updateTitle(title)
        +setMessages(messages)
        +archive()
    }

    class Message {
        +id: MessageId
        +conversationId: string
        +role: user|assistant|system
        +content: string
        +tokensUsed: number
        +modelId: string
        +latencyMs: number
        +create(params)
        +getId()
        +getContent()
        +getRole()
    }

    Conversation "1" --> "many" Message
```

### Domain Events

| Event | Trigger | Consumers |
|-------|---------|-----------|
| `LLMProviderCreatedEvent` | Provider registered | — |
| `LLMProviderUpdatedEvent` | Provider config changed | — |
| `ConversationStartedEvent` | New conversation created | — |
| `MessageSentEvent` | User or assistant message added | — |

---

## LLM Adapters

The `LLMAdapterFactory` selects the appropriate adapter based on the `providerType` of the organization's active provider.

### Supported Providers

| Provider | Adapter | Notes |
|----------|---------|-------|
| `anthropic` / `claude` | `ClaudeAdapter` | Uses `@anthropic-ai/sdk` |
| `openai` | `OpenAIAdapter` | Compatible with OpenAI API |
| `google` / `gemini` | `GeminiAdapter` | Uses `@google/generative-ai` |
| `deepseek` | `DeepSeekAdapter` | OpenAI-compatible API |
| `qwen` | `QwenAdapter` | Alibaba Tongyi API |
| `ollama` | `OllamaAdapter` | Local self-hosted LLM |
| `custom` | `CustomAdapter` | Any OpenAI-compatible endpoint |

All adapters implement `ILLMAdapter`:

```typescript
interface ILLMAdapter {
  chat(messages: LLMMessage[], config: ModelConfig): Promise<LLMResponse>;
  stream(messages: LLMMessage[], config: ModelConfig): AsyncIterable<string>;
  countTokens(messages: LLMMessage[]): Promise<number>;
  validateApiKey(apiKey: string): Promise<boolean>;
}
```

### Adapter Resolution

```mermaid
flowchart LR
    REQ[Chat Request] --> FACTORY[LLMAdapterFactory.getAdapter]
    FACTORY --> DB[(llm_providers)]
    DB --> FACTORY
    FACTORY --> SWITCH{providerType}
    SWITCH -- anthropic --> CLAUDE[ClaudeAdapter]
    SWITCH -- openai --> OPENAI[OpenAIAdapter]
    SWITCH -- google --> GEMINI[GeminiAdapter]
    SWITCH -- deepseek --> DS[DeepSeekAdapter]
    SWITCH -- ollama --> OL[OllamaAdapter]
    SWITCH -- custom --> CU[CustomAdapter]
    CLAUDE --> ANTHROPIC_API[Anthropic API]
    OPENAI --> OPENAI_API[OpenAI API]
    GEMINI --> GOOGLE_API[Google API]
```

---

## Context Injection

The `ContextCollectorService` fetches live observability data to inject as context into LLM prompts. This enables the LLM to answer questions about the user's current system state.

### Context Types

The `contextType` field on a conversation maps to a specific data domain:

| contextType | Data Fetched | Source |
|-------------|-------------|--------|
| `metrics` | Recent metric values + anomalies | ClickHouse |
| `logs` | Recent log entries | ClickHouse |
| `traces` | Recent trace spans | ClickHouse |
| `alerts` | Active alerts | PostgreSQL |
| `kubernetes-overview` | Cluster summary | PostgreSQL |
| `kubernetes-pods` | Pod status table | PostgreSQL |
| `anomaly-detection` | Detection rules + recent anomalies | PostgreSQL + ClickHouse |
| `cost-optimization` | Cloud account summaries | PostgreSQL + ClickHouse |
| `predictive-maintenance` | Health scores + predictions | PostgreSQL + ClickHouse |
| `iam` | User/role/permission summary | PostgreSQL |
| ... | 60+ context types | mixed |

### Context Injection Pipeline

```mermaid
sequenceDiagram
    participant USR as User
    participant CHAT as ChatController
    participant CTX as ContextCollectorService
    participant PB as PromptBuilderService
    participant ADAPTER as LLMAdapter

    USR->>CHAT: POST /chat/message {conversationId, content}
    CHAT->>CTX: collectContext(contextType, contextId, orgId)
    CTX-->>CHAT: ContextSnapshot {data, summary}
    CHAT->>PB: buildSystemPrompt(contextType, snapshot)
    PB-->>CHAT: System prompt with injected data
    CHAT->>ADAPTER: chat([systemPrompt, history, userMessage])
    ADAPTER-->>CHAT: LLMResponse {content, tokensUsed}
    CHAT-->>USR: {messageId, content, tokensUsed}
```

### Context Snapshots

Snapshots are persisted in the `llm_context_snapshots` PostgreSQL table, enabling the LLM to reference recent context in follow-up messages without re-fetching data.

---

## Streaming via SSE

The `POST /api/v2/chat/stream` endpoint delivers assistant responses as a real-time Server-Sent Events stream.

```mermaid
sequenceDiagram
    participant CLIENT as Browser / Frontend
    participant CHAT as ChatController
    participant ADAPTER as LLMAdapter.stream()

    CLIENT->>CHAT: POST /chat/stream (EventSource)
    CHAT->>ADAPTER: stream(messages, config)
    loop for each token chunk
        ADAPTER-->>CHAT: token string
        CHAT-->>CLIENT: data: {"token": "Hello"}\n\n
    end
    CHAT-->>CLIENT: data: {"done": true, "tokensUsed": 150}\n\n
```

**SSE event format:**
```json
data: {"token": "Hello"}

data: {"token": " world"}

data: {"done": true, "tokensUsed": 150, "latencyMs": 1250}
```

All adapters implement `stream()` returning an `AsyncIterable<string>`. The `ChatController` pipes chunks to the SSE response.

---

## Rate Limiting

`LLMRateLimiterGuard` enforces per-organization rate limits on chat endpoints.

| Limit | Default | Configuration |
|-------|---------|---------------|
| Requests per minute | 60 | `LLM_RATE_LIMIT_RPM` |
| Tokens per day | 1,000,000 | `LLM_RATE_LIMIT_TOKENS_PER_DAY` |
| Concurrent streams | 5 | `LLM_MAX_CONCURRENT_STREAMS` |

Rate limit counters are currently held in an **in-process map** (per instance, TTL-evicted), so limits are enforced per replica. For multi-instance correctness the counters should move to the shared cache layer, which is **Valkey by default** (`CACHE_L2_PROVIDER=valkey`, `VALKEY_HOST`/`VALKEY_PORT`) with **Redis as the supported secondary option** (`CACHE_L2_PROVIDER=redis`, `REDIS_HOST`/`REDIS_PORT`). Both providers speak the same protocol — the guard implementation stays provider-agnostic.

When limits are exceeded the guard returns HTTP 429 with a `Retry-After` header.

---

## Encryption

API keys are never stored in plaintext. `LLMEncryptionService` uses AES-256-GCM with a random 12-byte IV per encryption operation.

```
encryptedKey = base64(iv || ciphertext || authTag)
```

The encryption key is provided via `ENCRYPTION_KEY` (base64-encoded 32-byte key). Rotating the encryption key requires re-encrypting all stored provider API keys — use the admin key-rotation tool.

**Key hint:** Only the first 5 and last 4 characters of the raw key are stored as a display hint (e.g., `sk-an...4321`). The full key is never readable after storage.

---

## API Endpoints

All endpoints require JWT authentication (`Authorization: Bearer <token>`) and are prefixed with `/api/v2/`.

### Chat

| Method | Path | Permission | Description |
|--------|------|-----------|-------------|
| POST | `/api/v2/chat/message` | `llm:write` | Send message, get response |
| POST | `/api/v2/chat/stream` | `llm:write` | Send message, stream response via SSE |
| GET | `/api/v2/chat/conversations` | `llm:read` | List user conversations |
| GET | `/api/v2/chat/conversations/:id` | `llm:read` | Get conversation with messages |
| POST | `/api/v2/chat/conversations/:id/archive` | `llm:write` | Archive conversation |
| DELETE | `/api/v2/chat/conversations/:id` | `llm:write` | Delete conversation |

### Insights (AI Analysis)

| Method | Path | Permission | Description |
|--------|------|-----------|-------------|
| POST | `/api/v2/insights/generate` | `llm:write` | Generate structured insight |
| POST | `/api/v2/insights/chronology` | `llm:write` | Build incident timeline |
| POST | `/api/v2/insights/root-cause` | `llm:write` | Root-cause analysis |
| POST | `/api/v2/insights/predict` | `llm:write` | Predictive analysis |
| POST | `/api/v2/insights/recommend` | `llm:write` | Get AI recommendations |
| POST | `/api/v2/insights/patterns` | `llm:write` | Detect behavioral patterns |

### LLM Providers

| Method | Path | Permission | Description |
|--------|------|-----------|-------------|
| POST | `/api/v2/llm-providers` | `llm:write` | Register a new LLM provider |
| GET | `/api/v2/llm-providers` | `llm:read` | List providers |
| GET | `/api/v2/llm-providers/default` | `llm:read` | Get default provider |
| POST | `/api/v2/llm-providers/test-key` | `llm:write` | Test a raw API key |
| GET | `/api/v2/llm-providers/:id` | `llm:read` | Get provider by ID |
| PATCH | `/api/v2/llm-providers/:id` | `llm:write` | Update provider |
| POST | `/api/v2/llm-providers/:id/set-default` | `llm:write` | Set as default |
| POST | `/api/v2/llm-providers/:id/validate` | `llm:write` | Validate stored API key |
| DELETE | `/api/v2/llm-providers/:id` | `llm:delete` | Delete provider |

---

## Database Schema

### PostgreSQL Tables

**`llm_providers`**

| Column | Type | Notes |
|--------|------|-------|
| id | uuid | PK |
| organization_id | uuid | FK → organizations |
| name | varchar(255) | |
| provider_type | varchar(50) | anthropic, openai, google, etc. |
| encrypted_api_key | text | AES-256-GCM encrypted |
| api_key_hint | varchar(50) | `sk-an...4321` |
| base_url | text | nullable |
| model_id | varchar(255) | e.g., `claude-sonnet-4-6` |
| model_config | jsonb | temperature, maxTokens, etc. |
| is_default | boolean | |
| is_active | boolean | |
| last_used_at | timestamptz | |
| usage_count | integer | |
| created_by | uuid | |
| created_at | timestamptz | |
| updated_at | timestamptz | |
| deleted_at | timestamptz | soft delete |

**`llm_conversations`**

| Column | Type | Notes |
|--------|------|-------|
| id | uuid | PK |
| organization_id | uuid | |
| user_id | uuid | FK → users |
| provider_id | uuid | FK → llm_providers |
| title | varchar(500) | nullable, auto-generated |
| context_type | varchar(100) | metrics, logs, alerts, etc. |
| context_id | varchar(255) | nullable |
| metadata | jsonb | |
| message_count | integer | |
| total_tokens_used | integer | |
| last_message_at | timestamptz | |
| is_archived | boolean | |
| created_at | timestamptz | |
| updated_at | timestamptz | |

**`llm_messages`**

| Column | Type | Notes |
|--------|------|-------|
| id | uuid | PK |
| conversation_id | uuid | FK → llm_conversations |
| role | varchar(20) | user, assistant, system |
| content | text | |
| tokens_used | integer | |
| model_id | varchar(255) | model used for this message |
| latency_ms | integer | |
| metadata | jsonb | |
| created_at | timestamptz | |

**`llm_context_snapshots`**

| Column | Type | Notes |
|--------|------|-------|
| id | uuid | PK |
| conversation_id | uuid | FK → llm_conversations |
| context_type | varchar(100) | |
| context_data | jsonb | fetched observability data |
| summary | text | LLM-generated summary |
| created_at | timestamptz | |

---

## ClickHouse Usage Analytics

LLM usage metrics are written to `llm_usage` in ClickHouse for cost tracking and quota enforcement.

**`llm_usage`** table schema:

| Column | Type | Notes |
|--------|------|-------|
| organization_id | String | |
| provider_id | String | |
| provider_type | String | |
| model_id | String | |
| user_id | String | |
| context_type | String | |
| input_tokens | UInt32 | |
| output_tokens | UInt32 | |
| total_tokens | UInt32 | |
| latency_ms | UInt32 | |
| is_streaming | Bool | |
| is_success | Bool | |
| error_code | String | |
| timestamp | DateTime64(3) | |

**Materialized views:**
- `llm_usage_5m_mv` — 5-minute aggregates
- `llm_usage_15m_mv` — 15-minute aggregates
- `llm_usage_hourly_mv` — hourly aggregates
- `llm_usage_daily_mv` — daily aggregates
- `llm_usage_6h_mv` — 6-hour aggregates
- `llm_context_analytics_mv` — per-context-type usage summaries

---

## Configuration

```bash
# Encryption
ENCRYPTION_KEY=<base64-encoded-32-bytes>   # Required for API key encryption

# Rate Limiting
LLM_RATE_LIMIT_RPM=60
LLM_RATE_LIMIT_TOKENS_PER_DAY=1000000
LLM_MAX_CONCURRENT_STREAMS=5

# Defaults
LLM_DEFAULT_MAX_TOKENS=4096
LLM_DEFAULT_TEMPERATURE=0.3

# ClickHouse (shared with platform)
CLICKHOUSE_DB=telemetryflow_db

# Shared cache (for future distributed rate-limit counters)
# Valkey is the platform default; Redis is the secondary option (same protocol)
CACHE_L2_PROVIDER=valkey
# VALKEY_HOST=localhost
# VALKEY_PORT=6380
# CACHE_L2_PROVIDER=redis
# REDIS_HOST=localhost
# REDIS_PORT=6379
```

---

## Model Configuration

Default `ModelConfig` values applied to all conversations unless overridden per provider:

| Parameter | Default | Description |
|-----------|---------|-------------|
| `temperature` | 0.3 | Response creativity (0=deterministic, 2=creative) |
| `maxTokens` | 4096 | Maximum response tokens |
| `topP` | 1.0 | Nucleus sampling threshold |
| `frequencyPenalty` | 0.0 | Penalizes repeated tokens |
| `presencePenalty` | 0.0 | Penalizes tokens already present |
| `samplingMode` | `balanced` | balanced \| precise \| creative |

System prompts are constructed dynamically by `PromptBuilderService` based on:
1. The organization's configured system prompt (from `llm_providers.model_config.systemPrompt`)
2. TelemetryFlow's base observability persona
3. Injected context data from `ContextCollectorService`

---

## Permissions (RBAC)

| Permission | Tier Access | Description |
|------------|-------------|-------------|
| `llm:read` | Viewer+ | List providers and conversations |
| `llm:write` | Developer+ | Send messages, create providers |
| `llm:delete` | Administrator+ | Delete providers and conversations |

---

## Error Handling

- **Authentication errors** from the LLM provider (HTTP 401, 403) are surfaced as HTTP 400 with a descriptive message. The raw API key is never logged.
- **Rate limit errors** from upstream providers (HTTP 429) are retried once with exponential backoff before returning HTTP 503.
- **Token limit exceeded** — the `PromptBuilderService` truncates conversation history to fit within `maxContextTokens`. Oldest messages are trimmed first; the system prompt is always preserved.
- **Streaming errors** — if the stream is interrupted mid-response, a final `data: {"error": "stream_interrupted"}` event is sent and the partial response is saved to the conversation.
- **Encryption failures** — if `ENCRYPTION_KEY` is missing at startup, the module throws `ConfigurationError` and the application fails to boot.

---

## Testing

```bash
# Run all LLM tests
pnpm test --testPathPattern="modules/llm"

# Run with coverage
pnpm test:cov --testPathPattern="modules/llm"
```

**Test files:**
- `__tests__/ClaudeAdapter.spec.ts` — Anthropic SDK mocking and response mapping
- `__tests__/OpenAIAdapter.spec.ts` — OpenAI SDK mocking and response mapping
- `__tests__/LLMAdapterFactory.spec.ts` — provider type resolution
- `__tests__/Conversation.spec.ts` — aggregate behavior (message accumulation, title generation, events)
- `__tests__/LLMProvider.spec.ts` — aggregate lifecycle (activate/deactivate, updateModel, recordUsage)

**Coverage targets:**
- Domain layer: ≥ 95%
- Application layer: ≥ 90%
- Infrastructure layer: ≥ 85%
- Presentation layer: ≥ 85%

---

## Adding a New Provider

1. Create `infrastructure/providers/MyProviderAdapter.ts` implementing `ILLMAdapter`
2. Add the provider type to `ProviderTypeEnum` in `domain/value-objects/ProviderType.ts`
3. Register the adapter in `LLMAdapterFactory` under the new enum value
4. Add `getDefaultBaseUrl()` logic to `ProviderType`
5. Export the adapter from `infrastructure/providers/index.ts`
6. Write unit tests in `__tests__/MyProviderAdapter.spec.ts`

```typescript
// Example minimal adapter
@Injectable()
export class MyProviderAdapter implements ILLMAdapter {
  async chat(messages: LLMMessage[], config: ModelConfig): Promise<LLMResponse> {
    // Call provider API
  }

  async *stream(messages: LLMMessage[], config: ModelConfig): AsyncIterable<string> {
    // Yield tokens
  }

  async countTokens(messages: LLMMessage[]): Promise<number> {
    // Return estimated token count
  }

  async validateApiKey(apiKey: string): Promise<boolean> {
    // Verify key with a lightweight API call
  }
}
```
