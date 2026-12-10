/**
 * LLM API client
 * TASK-11: Frontend API client for BYOLLM AI Insights module
 */

import { collectorClient } from "./collector";
import { iamClient } from "./iam";
import { config } from "@/config";
import { getMockProviders } from "./llm-config";

// Import mock data from separate files
import { METRICS_MOCK_DATA, METRICS_CONVERSATION_TITLES } from "./llm-metrics";
import { LOGS_MOCK_DATA, LOGS_CONVERSATION_TITLES } from "./llm-logs";
import { TRACES_MOCK_DATA, TRACES_CONVERSATION_TITLES } from "./llm-traces";
import {
  ALERTS_MOCK_DATA,
  ALERTS_CONVERSATION_TITLES,
  ALERT_RULES_MOCK_DATA,
  ALERT_RULES_CONVERSATION_TITLES,
} from "./llm-alerts";
import {
  KUBERNETES_MOCK_DATA,
  KUBERNETES_CONVERSATION_TITLES,
  KUBERNETES_API_SERVER_MOCK_DATA,
  KUBERNETES_API_SERVER_CONVERSATION_TITLES,
  KUBERNETES_COREDNS_MOCK_DATA,
  KUBERNETES_COREDNS_CONVERSATION_TITLES,
} from "./llm-kubernetes";
import { AGENTS_MOCK_DATA, AGENTS_CONVERSATION_TITLES } from "./llm-agents";
import { UPTIME_MOCK_DATA, UPTIME_CONVERSATION_TITLES } from "./llm-uptime";
import {
  STATUS_PAGE_MOCK_DATA,
  STATUS_PAGE_CONVERSATION_TITLES,
} from "./llm-status-page";
import {
  CORRELATIONS_MOCK_DATA,
  CORRELATIONS_CONVERSATION_TITLES,
} from "./llm-correlations";
import {
  DASHBOARD_MOCK_DATA,
  DASHBOARD_CONVERSATION_TITLES,
} from "./llm-dashboard";
import {
  EXEMPLARS_MOCK_DATA,
  EXEMPLARS_CONVERSATION_TITLES,
} from "./llm-exemplars";
import {
  INFRA_CPU_MOCK_DATA,
  INFRA_CPU_CONVERSATION_TITLES,
  INFRA_MEMORY_MOCK_DATA,
  INFRA_MEMORY_CONVERSATION_TITLES,
  INFRA_STORAGE_MOCK_DATA,
  INFRA_STORAGE_CONVERSATION_TITLES,
  INFRA_NETWORK_MOCK_DATA,
  INFRA_NETWORK_CONVERSATION_TITLES,
  INFRA_OVERVIEW_CONVERSATION_TITLES,
} from "./llm-infra";
import {
  SERVICE_MAP_MOCK_DATA,
  SERVICE_MAP_CONVERSATION_TITLES,
} from "./llm-service-map";
import {
  NETWORK_MAP_MOCK_DATA,
  NETWORK_MAP_CONVERSATION_TITLES,
} from "./llm-network-map";
import { REPORTS_MOCK_DATA, REPORTS_CONVERSATION_TITLES } from "./llm-reports";
import { IAM_MOCK_DATA, IAM_CONVERSATION_TITLES } from "./llm-iam";
import { TENANCY_MOCK_DATA, TENANCY_CONVERSATION_TITLES } from "./llm-tenancy";
import { AUDIT_MOCK_DATA, AUDIT_CONVERSATION_TITLES } from "./llm-audit";
import {
  RETENTION_MOCK_DATA,
  RETENTION_CONVERSATION_TITLES,
} from "./llm-retention";
import {
  SUBSCRIPTION_MOCK_DATA,
  SUBSCRIPTION_CONVERSATION_TITLES,
} from "./llm-subscription";
import {
  API_KEYS_MOCK_DATA,
  API_KEYS_CONVERSATION_TITLES,
} from "./llm-api-keys";
import {
  NOTIFICATIONS_MOCK_DATA,
  NOTIFICATIONS_CONVERSATION_TITLES,
} from "./llm-notifications";
// IAM sub-feature contexts
import {
  IAM_USERS_MOCK_DATA,
  IAM_USERS_CONVERSATION_TITLES,
  IAM_ROLES_MOCK_DATA,
  IAM_ROLES_CONVERSATION_TITLES,
  IAM_PERMISSIONS_MOCK_DATA,
  IAM_PERMISSIONS_CONVERSATION_TITLES,
  IAM_MATRIX_MOCK_DATA,
  IAM_MATRIX_CONVERSATION_TITLES,
  IAM_ASSIGNMENTS_MOCK_DATA,
  IAM_ASSIGNMENTS_CONVERSATION_TITLES,
} from "./llm-iam";
// Tenancy sub-feature contexts
import {
  TENANCY_REGIONS_MOCK_DATA,
  TENANCY_REGIONS_CONVERSATION_TITLES,
  TENANCY_ORGANIZATIONS_MOCK_DATA,
  TENANCY_ORGANIZATIONS_CONVERSATION_TITLES,
  TENANCY_WORKSPACES_MOCK_DATA,
  TENANCY_WORKSPACES_CONVERSATION_TITLES,
  TENANCY_TENANTS_MOCK_DATA,
  TENANCY_TENANTS_CONVERSATION_TITLES,
} from "./llm-tenancy";
// System sub-feature contexts
import {
  SYSTEM_SETUP_MOCK_DATA,
  SYSTEM_SETUP_CONVERSATION_TITLES,
  SYSTEM_CHANNELS_MOCK_DATA,
  SYSTEM_CHANNELS_CONVERSATION_TITLES,
  AI_ASSISTANT_MOCK_DATA,
  AI_ASSISTANT_CONVERSATION_TITLES,
  DATA_MASKING_MOCK_DATA,
  DATA_MASKING_CONVERSATION_TITLES,
} from "./llm-system";
// Account sub-feature contexts
import {
  ACCOUNT_PROFILE_MOCK_DATA,
  ACCOUNT_PROFILE_CONVERSATION_TITLES,
  ACCOUNT_SECURITY_MOCK_DATA,
  ACCOUNT_SECURITY_CONVERSATION_TITLES,
  ACCOUNT_SESSIONS_MOCK_DATA,
  ACCOUNT_SESSIONS_CONVERSATION_TITLES,
  ACCOUNT_NOTIFICATIONS_MOCK_DATA,
  ACCOUNT_NOTIFICATIONS_CONVERSATION_TITLES,
  ACCOUNT_PREFERENCES_MOCK_DATA,
  ACCOUNT_PREFERENCES_CONVERSATION_TITLES,
  ACCOUNT_ORGANIZATION_MOCK_DATA,
  ACCOUNT_ORGANIZATION_CONVERSATION_TITLES,
} from "./llm-account";
// Cache Monitoring contexts
import {
  CACHE_REDIS_MOCK_DATA, CACHE_REDIS_CONVERSATION_TITLES,
  CACHE_MEMCACHE_MOCK_DATA, CACHE_MEMCACHE_CONVERSATION_TITLES,
  CACHE_VALKEY_MOCK_DATA, CACHE_VALKEY_CONVERSATION_TITLES,
} from "./llm-cache-monitoring";
// Queueing Monitoring contexts
import {
  QUEUEING_KAFKA_MOCK_DATA, QUEUEING_KAFKA_CONVERSATION_TITLES,
  CONFLUENT_KAFKA_MOCK_DATA, CONFLUENT_KAFKA_CONVERSATION_TITLES,
  RABBITMQ_MOCK_DATA, RABBITMQ_CONVERSATION_TITLES,
} from "./llm-queueing-monitoring";
// Pub/Sub Monitoring contexts
import {
  PUBSUB_REDIS_MOCK_DATA, PUBSUB_REDIS_CONVERSATION_TITLES,
  PUBSUB_MQTT_MOCK_DATA, PUBSUB_MQTT_CONVERSATION_TITLES,
  PUBSUB_GOOGLE_MOCK_DATA, PUBSUB_GOOGLE_CONVERSATION_TITLES,
} from "./llm-pubsub-monitoring";
// NATS Monitoring contexts
import {
  NATS_CORE_MOCK_DATA, NATS_CORE_CONVERSATION_TITLES,
  NATS_JETSTREAM_MOCK_DATA, NATS_JETSTREAM_CONVERSATION_TITLES,
} from "./llm-nats-monitoring";
// Extracted inline mock contexts (modularized)
import { ANOMALY_DETECTION_MOCK_DATA } from "./llm-anomaly-detection";
import { CORRECTIVE_MAINTENANCE_MOCK_DATA } from "./llm-corrective-maintenance";
import { PREDICTIVE_MAINTENANCE_MOCK_DATA } from "./llm-predictive-maintenance";
import { DB_MONITORING_INVENTORY_MOCK_DATA } from "./llm-db-monitoring-inventory";
import { COST_OPTIMIZATION_MOCK_DATA } from "./llm-cost-optimization";
import { DB_MONITORING_TIMESCALEDB_MOCK_DATA } from "./llm-db-monitoring-timescaledb";
import { DB_MONITORING_AURORA_MOCK_DATA } from "./llm-db-monitoring-aurora";
import { DB_MONITORING_MYSQL_MOCK_DATA } from "./llm-db-monitoring-mysql";
import { DB_MONITORING_CLICKHOUSE_MOCK_DATA } from "./llm-db-monitoring-clickhouse";
import { DB_MONITORING_MARIADB_MOCK_DATA } from "./llm-db-monitoring-mariadb";
import { DB_MONITORING_PERCONA_MOCK_DATA } from "./llm-db-monitoring-percona";
import { DB_MONITORING_SQLITE3_MOCK_DATA } from "./llm-db-monitoring-sqlite3";
import { DB_MONITORING_MSSQL_MOCK_DATA } from "./llm-db-monitoring-mssql";
import { DB_MONITORING_POSTGRESQL_MOCK_DATA } from "./llm-db-monitoring-postgresql";
import { DB_MONITORING_MONGODB_COMMUNITY_MOCK_DATA } from "./llm-db-monitoring-mongodb-community";
import { DB_MONITORING_MONGODB_ATLAS_MOCK_DATA } from "./llm-db-monitoring-mongodb-atlas";
import { DB_MONITORING_AWS_RDS_MYSQL_MOCK_DATA } from "./llm-db-monitoring-aws-rds-mysql";
import { DB_MONITORING_AWS_RDS_AURORA_MOCK_DATA } from "./llm-db-monitoring-aws-rds-aurora";
import { DB_MONITORING_AWS_DYNAMODB_MOCK_DATA } from "./llm-db-monitoring-aws-dynamodb";
import { DB_MONITORING_COCKROACHDB_MOCK_DATA } from "./llm-db-monitoring-cockroachdb";
import { DB_MONITORING_QAN_MOCK_DATA } from "./llm-db-monitoring-qan";

import type {
  LLMProvider,
  Conversation,
  ConversationDetail,
  ChatMessage,
  Insight,
  CreateLLMProviderRequest,
  UpdateLLMProviderRequest,
  SendMessageRequest,
  SendMessageResponse,
  GenerateInsightRequest,
  ListLLMProvidersQuery,
  ListConversationsQuery,
  PaginatedProviders,
  PaginatedConversations,
  ValidateApiKeyResponse,
  ContextType,
  InsightType,
  StreamEvent,
} from "@/types/llm";

// ==================== ENDPOINTS ====================

export const LLM_ENDPOINTS = {
  // Providers
  PROVIDERS: "/api/v2/llm/providers",
  PROVIDER: (id: string) => `/api/v2/llm/providers/${id}`,
  PROVIDER_DEFAULT: "/api/v2/llm/providers/default",
  PROVIDER_SET_DEFAULT: (id: string) =>
    `/api/v2/llm/providers/${id}/set-default`,
  PROVIDER_VALIDATE: (id: string) => `/api/v2/llm/providers/${id}/validate`,
  // Chat
  CHAT_MESSAGE: "/api/v2/llm/chat/message",
  CHAT_STREAM: "/api/v2/llm/chat/stream",
  CONVERSATIONS: "/api/v2/llm/chat/conversations",
  CONVERSATION: (id: string) => `/api/v2/llm/chat/conversations/${id}`,
  CONVERSATION_ARCHIVE: (id: string) =>
    `/api/v2/llm/chat/conversations/${id}/archive`,
  // Insights
  INSIGHTS_GENERATE: "/api/v2/llm/insights/generate",
  INSIGHTS_CHRONOLOGY: "/api/v2/llm/insights/chronology",
  INSIGHTS_ROOT_CAUSE: "/api/v2/llm/insights/root-cause",
  INSIGHTS_PREDICT: "/api/v2/llm/insights/predict",
  INSIGHTS_RECOMMEND: "/api/v2/llm/insights/recommend",
  INSIGHTS_PATTERNS: "/api/v2/llm/insights/patterns",
} as const;

// ==================== MOCK DATA ====================

function generateMockProviders(): LLMProvider[] {
  const org = "org-devopscorner";
  const d = (daysAgo: number) => new Date(Date.now() - daysAgo * 86400000).toISOString();
  const now = new Date().toISOString();
  const inactive = { isActive: false as const, usageCount: 0, lastUsedAt: undefined };

  return [
    // ─── anthropic (16 models, 3 active) ───
    { id: "provider-anthropic-claude-fable-1", organizationId: org, name: "Anthropic Claude Fable 1", providerType: "anthropic", apiKeyHint: "sk-an...E_ME", modelId: "claude-fable-1", baseUrl: "https://api.anthropic.com", modelConfig: { temperature: 0, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-anthropic-claude-fable-5", organizationId: org, name: "Anthropic Claude Fable 5", providerType: "anthropic", apiKeyHint: "sk-an...E_ME", modelId: "claude-fable-5", baseUrl: "https://api.anthropic.com", modelConfig: { temperature: 0, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-anthropic-claude-fable-5-1", organizationId: org, name: "Anthropic Claude Fable 5.1", providerType: "anthropic", apiKeyHint: "sk-an...E_ME", modelId: "claude-fable-5-1", baseUrl: "https://api.anthropic.com", modelConfig: { temperature: 0, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-anthropic-claude-haiku-4-5", organizationId: org, name: "Anthropic Claude Haiku 4.5", providerType: "anthropic", apiKeyHint: "sk-an...E_ME", modelId: "claude-haiku-4-5", baseUrl: "https://api.anthropic.com", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-anthropic-claude-haiku-4-5-20251001", organizationId: org, name: "Anthropic Claude Haiku 4.5 (Oct 2025)", providerType: "anthropic", apiKeyHint: "sk-an...E_ME", modelId: "claude-haiku-4-5-20251001", baseUrl: "https://api.anthropic.com", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-anthropic-claude-mythos-preview", organizationId: org, name: "Anthropic Claude Mythos Preview", providerType: "anthropic", apiKeyHint: "sk-an...E_ME", modelId: "claude-mythos-preview", baseUrl: "https://api.anthropic.com", modelConfig: { temperature: 0, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-anthropic-claude-opus-4-5", organizationId: org, name: "Anthropic Claude Opus 4.5", providerType: "anthropic", apiKeyHint: "sk-an...E_ME", modelId: "claude-opus-4-5", baseUrl: "https://api.anthropic.com", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-anthropic-claude-opus-4-6", organizationId: org, name: "Anthropic Claude Opus 4.6", providerType: "anthropic", apiKeyHint: "sk-an...E_ME", modelId: "claude-opus-4-6", baseUrl: "https://api.anthropic.com", modelConfig: { temperature: 0, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, isActive: true, usageCount: 1571, lastUsedAt: now, createdAt: d(30), updatedAt: now },
    { id: "provider-anthropic-claude-opus-4-7", organizationId: org, name: "Anthropic Claude Opus 4.7", providerType: "anthropic", apiKeyHint: "sk-an...E_ME", modelId: "claude-opus-4-7", baseUrl: "https://api.anthropic.com", modelConfig: { temperature: 0, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, isActive: true, usageCount: 1542, lastUsedAt: now, createdAt: d(30), updatedAt: now },
    { id: "provider-anthropic-claude-opus-4-8", organizationId: org, name: "Anthropic Claude Opus 4.8", providerType: "anthropic", apiKeyHint: "sk-an...E_ME", modelId: "claude-opus-4-8", baseUrl: "https://api.anthropic.com", modelConfig: { temperature: 0, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: true, isActive: true, usageCount: 1513, lastUsedAt: now, createdAt: d(30), updatedAt: now },
    { id: "provider-anthropic-claude-opus-5", organizationId: org, name: "Anthropic Claude Opus 5", providerType: "anthropic", apiKeyHint: "sk-an...E_ME", modelId: "claude-opus-5", baseUrl: "https://api.anthropic.com", modelConfig: { temperature: 0, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-anthropic-claude-opus-5-5", organizationId: org, name: "Anthropic Claude Opus 5.5", providerType: "anthropic", apiKeyHint: "sk-an...E_ME", modelId: "claude-opus-5-5", baseUrl: "https://api.anthropic.com", modelConfig: { temperature: 0, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-anthropic-claude-sonnet-4-20250514", organizationId: org, name: "Anthropic Claude Sonnet 4", providerType: "anthropic", apiKeyHint: "sk-an...E_ME", modelId: "claude-sonnet-4-20250514", baseUrl: "https://api.anthropic.com", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-anthropic-claude-sonnet-4-5-20250929", organizationId: org, name: "Anthropic Claude Sonnet 4.5", providerType: "anthropic", apiKeyHint: "sk-an...E_ME", modelId: "claude-sonnet-4-5-20250929", baseUrl: "https://api.anthropic.com", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-anthropic-claude-sonnet-4-6", organizationId: org, name: "Anthropic Claude Sonnet 4.6", providerType: "anthropic", apiKeyHint: "sk-an...E_ME", modelId: "claude-sonnet-4-6", baseUrl: "https://api.anthropic.com", modelConfig: { temperature: 0, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-anthropic-claude-sonnet-5", organizationId: org, name: "Anthropic Claude Sonnet 5", providerType: "anthropic", apiKeyHint: "sk-an...E_ME", modelId: "claude-sonnet-5", baseUrl: "https://api.anthropic.com", modelConfig: { temperature: 0, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    // ─── azure-openai (13 models, 0 active) ───
    { id: "provider-azure-openai-gpt-4-1", organizationId: org, name: "Azure OpenAI GPT-4.1", providerType: "azure-openai", apiKeyHint: "azure...E_ME", modelId: "gpt-4.1", baseUrl: "https://YOUR-RESOURCE.openai.azure.com", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-azure-openai-gpt-4o", organizationId: org, name: "Azure OpenAI GPT-4o", providerType: "azure-openai", apiKeyHint: "azure...E_ME", modelId: "gpt-4o", baseUrl: "https://YOUR-RESOURCE.openai.azure.com", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-azure-openai-gpt-4o-mini", organizationId: org, name: "Azure OpenAI GPT-4o Mini", providerType: "azure-openai", apiKeyHint: "azure...E_ME", modelId: "gpt-4o-mini", baseUrl: "https://YOUR-RESOURCE.openai.azure.com", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-azure-openai-gpt-5", organizationId: org, name: "Azure OpenAI GPT-5", providerType: "azure-openai", apiKeyHint: "azure...E_ME", modelId: "gpt-5", baseUrl: "https://YOUR-RESOURCE.openai.azure.com", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-azure-openai-gpt-5-5", organizationId: org, name: "Azure OpenAI GPT-5.5", providerType: "azure-openai", apiKeyHint: "azure...E_ME", modelId: "gpt-5.5", baseUrl: "https://YOUR-RESOURCE.openai.azure.com", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-azure-openai-gpt-5-6-luna", organizationId: org, name: "Azure OpenAI GPT-5.6 Luna", providerType: "azure-openai", apiKeyHint: "azure...E_ME", modelId: "gpt-5.6-luna", baseUrl: "https://YOUR-RESOURCE.openai.azure.com", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-azure-openai-gpt-5-6-sol", organizationId: org, name: "Azure OpenAI GPT-5.6 Sol", providerType: "azure-openai", apiKeyHint: "azure...E_ME", modelId: "gpt-5.6-sol", baseUrl: "https://YOUR-RESOURCE.openai.azure.com", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-azure-openai-gpt-5-6-terra", organizationId: org, name: "Azure OpenAI GPT-5.6 Terra", providerType: "azure-openai", apiKeyHint: "azure...E_ME", modelId: "gpt-5.6-terra", baseUrl: "https://YOUR-RESOURCE.openai.azure.com", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-azure-openai-gpt-6-astra", organizationId: org, name: "Azure OpenAI GPT-6 Astra", providerType: "azure-openai", apiKeyHint: "azure...E_ME", modelId: "gpt-6-astra", baseUrl: "https://YOUR-RESOURCE.openai.azure.com", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-azure-openai-gpt-6-luna", organizationId: org, name: "Azure OpenAI GPT-6 Luna", providerType: "azure-openai", apiKeyHint: "azure...E_ME", modelId: "gpt-6-luna", baseUrl: "https://YOUR-RESOURCE.openai.azure.com", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-azure-openai-gpt-6-sol", organizationId: org, name: "Azure OpenAI GPT-6 Sol", providerType: "azure-openai", apiKeyHint: "azure...E_ME", modelId: "gpt-6-sol", baseUrl: "https://YOUR-RESOURCE.openai.azure.com", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-azure-openai-o3", organizationId: org, name: "Azure OpenAI o3", providerType: "azure-openai", apiKeyHint: "azure...E_ME", modelId: "o3", baseUrl: "https://YOUR-RESOURCE.openai.azure.com", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-azure-openai-o4-mini", organizationId: org, name: "Azure OpenAI o4 Mini", providerType: "azure-openai", apiKeyHint: "azure...E_ME", modelId: "o4-mini", baseUrl: "https://YOUR-RESOURCE.openai.azure.com", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    // ─── bedrock-mantle (18 models, 3 active) ───
    { id: "provider-bedrock-mantle-amazon-nova-lite", organizationId: org, name: "Bedrock Amazon Nova Lite", providerType: "bedrock-mantle", apiKeyHint: "bedr-...E_ME", modelId: "amazon.nova-lite", baseUrl: "https://bedrock-mantle.us-east-1.api.aws/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-bedrock-mantle-amazon-nova-premier", organizationId: org, name: "Bedrock Amazon Nova Premier", providerType: "bedrock-mantle", apiKeyHint: "bedr-...E_ME", modelId: "amazon.nova-premier", baseUrl: "https://bedrock-mantle.us-east-1.api.aws/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-bedrock-mantle-amazon-nova-pro", organizationId: org, name: "Bedrock Amazon Nova Pro", providerType: "bedrock-mantle", apiKeyHint: "bedr-...E_ME", modelId: "amazon.nova-pro", baseUrl: "https://bedrock-mantle.us-east-1.api.aws/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-bedrock-mantle-anthropic-claude-fable-5-1", organizationId: org, name: "Bedrock Claude Fable 5.1", providerType: "bedrock-mantle", apiKeyHint: "bedr-...E_ME", modelId: "anthropic.claude-fable-5-1", baseUrl: "https://bedrock-mantle.us-east-1.api.aws/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-bedrock-mantle-anthropic-claude-opus-5", organizationId: org, name: "Bedrock Claude Opus 5", providerType: "bedrock-mantle", apiKeyHint: "bedr-...E_ME", modelId: "anthropic.claude-opus-5", baseUrl: "https://bedrock-mantle.us-east-1.api.aws/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-bedrock-mantle-anthropic-claude-opus-5-5", organizationId: org, name: "Bedrock Claude Opus 5.5", providerType: "bedrock-mantle", apiKeyHint: "bedr-...E_ME", modelId: "anthropic.claude-opus-5-5", baseUrl: "https://bedrock-mantle.us-east-1.api.aws/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, isActive: true, usageCount: 1484, lastUsedAt: now, createdAt: d(30), updatedAt: now },
    { id: "provider-bedrock-mantle-deepseek-r1", organizationId: org, name: "Bedrock DeepSeek R1", providerType: "bedrock-mantle", apiKeyHint: "bedr-...E_ME", modelId: "deepseek.r1", baseUrl: "https://bedrock-mantle.us-east-1.api.aws/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-bedrock-mantle-deepseek-v3", organizationId: org, name: "Bedrock DeepSeek V3", providerType: "bedrock-mantle", apiKeyHint: "bedr-...E_ME", modelId: "deepseek.v3", baseUrl: "https://bedrock-mantle.us-east-1.api.aws/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-bedrock-mantle-deepseek-v3-2", organizationId: org, name: "Bedrock DeepSeek V3.2", providerType: "bedrock-mantle", apiKeyHint: "bedr-...E_ME", modelId: "deepseek.v3-2", baseUrl: "https://bedrock-mantle.us-east-1.api.aws/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, isActive: true, usageCount: 1455, lastUsedAt: now, createdAt: d(30), updatedAt: now },
    { id: "provider-bedrock-mantle-meta-llama3-3-70b-instruct", organizationId: org, name: "Bedrock Llama 3.3 70B Instruct", providerType: "bedrock-mantle", apiKeyHint: "bedr-...E_ME", modelId: "meta.llama3-3-70b-instruct", baseUrl: "https://bedrock-mantle.us-east-1.api.aws/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-bedrock-mantle-meta-llama4-maverick", organizationId: org, name: "Bedrock Llama 4 Maverick", providerType: "bedrock-mantle", apiKeyHint: "bedr-...E_ME", modelId: "meta.llama4-maverick", baseUrl: "https://bedrock-mantle.us-east-1.api.aws/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-bedrock-mantle-meta-llama4-scout", organizationId: org, name: "Bedrock Llama 4 Scout", providerType: "bedrock-mantle", apiKeyHint: "bedr-...E_ME", modelId: "meta.llama4-scout", baseUrl: "https://bedrock-mantle.us-east-1.api.aws/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-bedrock-mantle-mistral-magistral-small", organizationId: org, name: "Bedrock Magistral Small", providerType: "bedrock-mantle", apiKeyHint: "bedr-...E_ME", modelId: "mistral.magistral-small", baseUrl: "https://bedrock-mantle.us-east-1.api.aws/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-bedrock-mantle-mistral-mistral-large-3", organizationId: org, name: "Bedrock Mistral Large 3", providerType: "bedrock-mantle", apiKeyHint: "bedr-...E_ME", modelId: "mistral.mistral-large-3", baseUrl: "https://bedrock-mantle.us-east-1.api.aws/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-bedrock-mantle-mistral-pixtral-large", organizationId: org, name: "Bedrock Pixtral Large", providerType: "bedrock-mantle", apiKeyHint: "bedr-...E_ME", modelId: "mistral.pixtral-large", baseUrl: "https://bedrock-mantle.us-east-1.api.aws/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-bedrock-mantle-openai-gpt-6-astra", organizationId: org, name: "Bedrock GPT-6 Astra", providerType: "bedrock-mantle", apiKeyHint: "bedr-...E_ME", modelId: "openai.gpt-6-astra", baseUrl: "https://bedrock-mantle.us-east-1.api.aws/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-bedrock-mantle-openai-gpt-6-sol", organizationId: org, name: "Bedrock GPT-6 Sol", providerType: "bedrock-mantle", apiKeyHint: "bedr-...E_ME", modelId: "openai.gpt-6-sol", baseUrl: "https://bedrock-mantle.us-east-1.api.aws/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-bedrock-mantle-openai-gpt-oss-120b", organizationId: org, name: "Bedrock GPT-OSS 120B", providerType: "bedrock-mantle", apiKeyHint: "bedr-...E_ME", modelId: "openai.gpt-oss-120b", baseUrl: "https://bedrock-mantle.us-east-1.api.aws/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, isActive: true, usageCount: 1426, lastUsedAt: now, createdAt: d(30), updatedAt: now },
    // ─── custom (1 models, 0 active) ───
    { id: "provider-custom-custom-model-v1", organizationId: org, name: "Custom API Endpoint", providerType: "custom", apiKeyHint: "custo...E_ME", modelId: "custom-model-v1", baseUrl: "http://localhost:8000/v1", modelConfig: { temperature: 0.7, maxTokens: 2048, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    // ─── deepinfra (9 models, 0 active) ───
    { id: "provider-deepinfra-qwen-qwen2-5-72b-instruct", organizationId: org, name: "DeepInfra Qwen2.5 72B Instruct", providerType: "deepinfra", apiKeyHint: "di-CO...E_ME", modelId: "Qwen/Qwen2.5-72B-Instruct", baseUrl: "https://api.deepinfra.com/v1/openai", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-deepinfra-qwen-qwen3-8-2-4t-a95b", organizationId: org, name: "DeepInfra Qwen3.8 2.4T A95B", providerType: "deepinfra", apiKeyHint: "di-CO...E_ME", modelId: "Qwen/Qwen3.8-2.4T-A95B", baseUrl: "https://api.deepinfra.com/v1/openai", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-deepinfra-xiaomimimo-mimo-v2-6-pro", organizationId: org, name: "DeepInfra MiMo V2.6 Pro", providerType: "deepinfra", apiKeyHint: "di-CO...E_ME", modelId: "XiaomiMiMo/MiMo-V2.6-Pro", baseUrl: "https://api.deepinfra.com/v1/openai", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-deepinfra-deepseek-ai-deepseek-v3", organizationId: org, name: "DeepInfra DeepSeek V3", providerType: "deepinfra", apiKeyHint: "di-CO...E_ME", modelId: "deepseek-ai/DeepSeek-V3", baseUrl: "https://api.deepinfra.com/v1/openai", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-deepinfra-deepseek-ai-deepseek-v3-2", organizationId: org, name: "DeepInfra DeepSeek V3.2", providerType: "deepinfra", apiKeyHint: "di-CO...E_ME", modelId: "deepseek-ai/DeepSeek-V3.2", baseUrl: "https://api.deepinfra.com/v1/openai", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-deepinfra-deepseek-ai-deepseek-v4-1-flash", organizationId: org, name: "DeepInfra DeepSeek V4.1 Flash", providerType: "deepinfra", apiKeyHint: "di-CO...E_ME", modelId: "deepseek-ai/DeepSeek-V4.1-Flash", baseUrl: "https://api.deepinfra.com/v1/openai", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-deepinfra-meta-llama-llama-3-3-70b-instruct", organizationId: org, name: "DeepInfra Llama 3.3 70B Instruct", providerType: "deepinfra", apiKeyHint: "di-CO...E_ME", modelId: "meta-llama/Llama-3.3-70B-Instruct", baseUrl: "https://api.deepinfra.com/v1/openai", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-deepinfra-moonshotai-kimi-k3", organizationId: org, name: "DeepInfra Kimi K3", providerType: "deepinfra", apiKeyHint: "di-CO...E_ME", modelId: "moonshotai/Kimi-K3", baseUrl: "https://api.deepinfra.com/v1/openai", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-deepinfra-zai-org-glm-5-3", organizationId: org, name: "DeepInfra GLM-5.3", providerType: "deepinfra", apiKeyHint: "di-CO...E_ME", modelId: "zai-org/GLM-5.3", baseUrl: "https://api.deepinfra.com/v1/openai", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    // ─── deepseek (3 models, 0 active) ───
    { id: "provider-deepseek-deepseek-flash", organizationId: org, name: "DeepSeek V4.1 Flash", providerType: "deepseek", apiKeyHint: "sk-CO...E_ME", modelId: "deepseek-flash", baseUrl: "https://api.deepseek.com", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-deepseek-deepseek-v4-flash", organizationId: org, name: "DeepSeek V4 Flash", providerType: "deepseek", apiKeyHint: "sk-CO...E_ME", modelId: "deepseek-v4-flash", baseUrl: "https://api.deepseek.com", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-deepseek-deepseek-v4-pro", organizationId: org, name: "DeepSeek V4 Pro", providerType: "deepseek", apiKeyHint: "sk-CO...E_ME", modelId: "deepseek-v4-pro", baseUrl: "https://api.deepseek.com", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    // ─── fireworks (6 models, 0 active) ───
    { id: "provider-fireworks-accounts-fireworks-models-deepseek-v4-flash", organizationId: org, name: "Fireworks DeepSeek V4 Flash", providerType: "fireworks", apiKeyHint: "fw-CO...E_ME", modelId: "accounts/fireworks/models/deepseek-v4-flash", baseUrl: "https://api.fireworks.ai/inference/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-fireworks-accounts-fireworks-models-deepseek-v4-pro-0813", organizationId: org, name: "Fireworks DeepSeek V4 Pro", providerType: "fireworks", apiKeyHint: "fw-CO...E_ME", modelId: "accounts/fireworks/models/deepseek-v4-pro-0813", baseUrl: "https://api.fireworks.ai/inference/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-fireworks-accounts-fireworks-models-kimi-k3", organizationId: org, name: "Fireworks Kimi K3", providerType: "fireworks", apiKeyHint: "fw-CO...E_ME", modelId: "accounts/fireworks/models/kimi-k3", baseUrl: "https://api.fireworks.ai/inference/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-fireworks-accounts-fireworks-models-llama-v3p3-70b-instruct", organizationId: org, name: "Fireworks Llama 3.3 70B Instruct", providerType: "fireworks", apiKeyHint: "fw-CO...E_ME", modelId: "accounts/fireworks/models/llama-v3p3-70b-instruct", baseUrl: "https://api.fireworks.ai/inference/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-fireworks-accounts-fireworks-models-qwen2p5-72b-instruct", organizationId: org, name: "Fireworks Qwen2.5 72B Instruct", providerType: "fireworks", apiKeyHint: "fw-CO...E_ME", modelId: "accounts/fireworks/models/qwen2p5-72b-instruct", baseUrl: "https://api.fireworks.ai/inference/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-fireworks-accounts-fireworks-models-qwen3-235b-a22b", organizationId: org, name: "Fireworks Qwen3 235B A22B", providerType: "fireworks", apiKeyHint: "fw-CO...E_ME", modelId: "accounts/fireworks/models/qwen3-235b-a22b", baseUrl: "https://api.fireworks.ai/inference/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    // ─── google (13 models, 3 active) ───
    { id: "provider-google-gemini-1-5-flash", organizationId: org, name: "Google Gemini 1.5 Flash", providerType: "google", apiKeyHint: "AI-CO...E_ME", modelId: "gemini-1.5-flash", baseUrl: "https://generativelanguage.googleapis.com", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-google-gemini-1-5-pro", organizationId: org, name: "Google Gemini 1.5 Pro", providerType: "google", apiKeyHint: "AI-CO...E_ME", modelId: "gemini-1.5-pro", baseUrl: "https://generativelanguage.googleapis.com", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-google-gemini-2-5-flash", organizationId: org, name: "Google Gemini 2.5 Flash", providerType: "google", apiKeyHint: "AI-CO...E_ME", modelId: "gemini-2.5-flash", baseUrl: "https://generativelanguage.googleapis.com", modelConfig: { temperature: 0.7, maxTokens: 65536, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-google-gemini-2-5-flash-lite", organizationId: org, name: "Google Gemini 2.5 Flash-Lite", providerType: "google", apiKeyHint: "AI-CO...E_ME", modelId: "gemini-2.5-flash-lite", baseUrl: "https://generativelanguage.googleapis.com", modelConfig: { temperature: 0.7, maxTokens: 65536, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-google-gemini-2-5-pro", organizationId: org, name: "Google Gemini 2.5 Pro", providerType: "google", apiKeyHint: "AI-CO...E_ME", modelId: "gemini-2.5-pro", baseUrl: "https://generativelanguage.googleapis.com", modelConfig: { temperature: 0.7, maxTokens: 65536, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-google-gemini-3-flash-preview", organizationId: org, name: "Google Gemini 3 Flash Preview", providerType: "google", apiKeyHint: "AI-CO...E_ME", modelId: "gemini-3-flash-preview", baseUrl: "https://generativelanguage.googleapis.com", modelConfig: { temperature: 0.7, maxTokens: 65536, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-google-gemini-3-1-flash-lite", organizationId: org, name: "Google Gemini 3.1 Flash-Lite", providerType: "google", apiKeyHint: "AI-CO...E_ME", modelId: "gemini-3.1-flash-lite", baseUrl: "https://generativelanguage.googleapis.com", modelConfig: { temperature: 0.7, maxTokens: 65536, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-google-gemini-3-1-pro-preview", organizationId: org, name: "Google Gemini 3.1 Pro Preview", providerType: "google", apiKeyHint: "AI-CO...E_ME", modelId: "gemini-3.1-pro-preview", baseUrl: "https://generativelanguage.googleapis.com", modelConfig: { temperature: 0.7, maxTokens: 65536, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-google-gemini-3-5-flash", organizationId: org, name: "Google Gemini 3.5 Flash", providerType: "google", apiKeyHint: "AI-CO...E_ME", modelId: "gemini-3.5-flash", baseUrl: "https://generativelanguage.googleapis.com", modelConfig: { temperature: 0.7, maxTokens: 65536, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-google-gemini-3-5-flash-lite", organizationId: org, name: "Google Gemini 3.5 Flash-Lite", providerType: "google", apiKeyHint: "AI-CO...E_ME", modelId: "gemini-3.5-flash-lite", baseUrl: "https://generativelanguage.googleapis.com", modelConfig: { temperature: 0.7, maxTokens: 65536, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-google-gemini-3-6-flash", organizationId: org, name: "Google Gemini 3.6 Flash", providerType: "google", apiKeyHint: "AI-CO...E_ME", modelId: "gemini-3.6-flash", baseUrl: "https://generativelanguage.googleapis.com", modelConfig: { temperature: 0.7, maxTokens: 65536, topP: 1, samplingMode: "auto" }, isDefault: false, isActive: true, usageCount: 1397, lastUsedAt: now, createdAt: d(30), updatedAt: now },
    { id: "provider-google-gemini-3-7-flash", organizationId: org, name: "Google Gemini 3.7 Flash", providerType: "google", apiKeyHint: "AI-CO...E_ME", modelId: "gemini-3.7-flash", baseUrl: "https://generativelanguage.googleapis.com", modelConfig: { temperature: 0.7, maxTokens: 65536, topP: 1, samplingMode: "auto" }, isDefault: false, isActive: true, usageCount: 1368, lastUsedAt: now, createdAt: d(30), updatedAt: now },
    { id: "provider-google-gemini-3-8-flash", organizationId: org, name: "Google Gemini 3.8 Flash", providerType: "google", apiKeyHint: "AI-CO...E_ME", modelId: "gemini-3.8-flash", baseUrl: "https://generativelanguage.googleapis.com", modelConfig: { temperature: 0.7, maxTokens: 65536, topP: 1, samplingMode: "auto" }, isDefault: false, isActive: true, usageCount: 1339, lastUsedAt: now, createdAt: d(30), updatedAt: now },
    // ─── grok (14 models, 0 active) ───
    { id: "provider-grok-grok-2", organizationId: org, name: "xAI Grok 2", providerType: "grok", apiKeyHint: "xai-C...E_ME", modelId: "grok-2", baseUrl: "https://api.x.ai/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-grok-grok-2-mini", organizationId: org, name: "xAI Grok 2 Mini", providerType: "grok", apiKeyHint: "xai-C...E_ME", modelId: "grok-2-mini", baseUrl: "https://api.x.ai/v1", modelConfig: { temperature: 0.7, maxTokens: 4096, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-grok-grok-3", organizationId: org, name: "xAI Grok 3", providerType: "grok", apiKeyHint: "xai-C...E_ME", modelId: "grok-3", baseUrl: "https://api.x.ai/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-grok-grok-3-mini", organizationId: org, name: "xAI Grok 3 Mini", providerType: "grok", apiKeyHint: "xai-C...E_ME", modelId: "grok-3-mini", baseUrl: "https://api.x.ai/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-grok-grok-4-1-fast-non-reasoning", organizationId: org, name: "xAI Grok 4.1 Fast Non-Reasoning", providerType: "grok", apiKeyHint: "xai-C...E_ME", modelId: "grok-4-1-fast-non-reasoning", baseUrl: "https://api.x.ai/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-grok-grok-4-1-fast-reasoning", organizationId: org, name: "xAI Grok 4.1 Fast Reasoning", providerType: "grok", apiKeyHint: "xai-C...E_ME", modelId: "grok-4-1-fast-reasoning", baseUrl: "https://api.x.ai/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-grok-grok-4-20-0309-non-reasoning", organizationId: org, name: "xAI Grok 4.20 Non-Reasoning", providerType: "grok", apiKeyHint: "xai-C...E_ME", modelId: "grok-4.20-0309-non-reasoning", baseUrl: "https://api.x.ai/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-grok-grok-4-20-0309-reasoning", organizationId: org, name: "xAI Grok 4.20 Reasoning", providerType: "grok", apiKeyHint: "xai-C...E_ME", modelId: "grok-4.20-0309-reasoning", baseUrl: "https://api.x.ai/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-grok-grok-4-20-multi-agent-0309", organizationId: org, name: "xAI Grok 4.20 Multi-Agent", providerType: "grok", apiKeyHint: "xai-C...E_ME", modelId: "grok-4.20-multi-agent-0309", baseUrl: "https://api.x.ai/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-grok-grok-4-3", organizationId: org, name: "xAI Grok 4.3", providerType: "grok", apiKeyHint: "xai-C...E_ME", modelId: "grok-4.3", baseUrl: "https://api.x.ai/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-grok-grok-4-5", organizationId: org, name: "xAI Grok 4.5", providerType: "grok", apiKeyHint: "xai-C...E_ME", modelId: "grok-4.5", baseUrl: "https://api.x.ai/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-grok-grok-4-6", organizationId: org, name: "xAI Grok 4.6", providerType: "grok", apiKeyHint: "xai-C...E_ME", modelId: "grok-4.6", baseUrl: "https://api.x.ai/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-grok-grok-4-7", organizationId: org, name: "xAI Grok 4.7", providerType: "grok", apiKeyHint: "xai-C...E_ME", modelId: "grok-4.7", baseUrl: "https://api.x.ai/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-grok-grok-build-0-1", organizationId: org, name: "xAI Grok Build 0.1", providerType: "grok", apiKeyHint: "xai-C...E_ME", modelId: "grok-build-0.1", baseUrl: "https://api.x.ai/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    // ─── groq (6 models, 0 active) ───
    { id: "provider-groq-llama-3-1-8b-instant", organizationId: org, name: "Groq Llama 3.1 8B Instant", providerType: "groq", apiKeyHint: "gsk_C...E_ME", modelId: "llama-3.1-8b-instant", baseUrl: "https://api.groq.com/openai/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-groq-llama-3-3-70b-versatile", organizationId: org, name: "Groq Llama 3.3 70B Versatile", providerType: "groq", apiKeyHint: "gsk_C...E_ME", modelId: "llama-3.3-70b-versatile", baseUrl: "https://api.groq.com/openai/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-groq-minimaxai-minimax-m2-7", organizationId: org, name: "Groq MiniMax M2.7", providerType: "groq", apiKeyHint: "gsk_C...E_ME", modelId: "minimaxai/minimax-m2.7", baseUrl: "https://api.groq.com/openai/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-groq-openai-gpt-oss-120b", organizationId: org, name: "Groq GPT-OSS 120B", providerType: "groq", apiKeyHint: "gsk_C...E_ME", modelId: "openai/gpt-oss-120b", baseUrl: "https://api.groq.com/openai/v1", modelConfig: { temperature: 0.7, maxTokens: 32768, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-groq-openai-gpt-oss-20b", organizationId: org, name: "Groq GPT-OSS 20B", providerType: "groq", apiKeyHint: "gsk_C...E_ME", modelId: "openai/gpt-oss-20b", baseUrl: "https://api.groq.com/openai/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-groq-qwen-qwen3-8-27b", organizationId: org, name: "Groq Qwen3.8 27B", providerType: "groq", apiKeyHint: "gsk_C...E_ME", modelId: "qwen/qwen3.8-27b", baseUrl: "https://api.groq.com/openai/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    // ─── kimi (4 models, 0 active) ───
    { id: "provider-kimi-kimi-k2-6", organizationId: org, name: "Kimi K2.6", providerType: "kimi", apiKeyHint: "sk-mo...E_ME", modelId: "kimi-k2.6", baseUrl: "https://api.moonshot.ai/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-kimi-kimi-k2-7-code", organizationId: org, name: "Kimi K2.7 Code", providerType: "kimi", apiKeyHint: "sk-mo...E_ME", modelId: "kimi-k2.7-code", baseUrl: "https://api.moonshot.ai/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-kimi-kimi-k2-7-code-highspeed", organizationId: org, name: "Kimi K2.7 Code Highspeed", providerType: "kimi", apiKeyHint: "sk-mo...E_ME", modelId: "kimi-k2.7-code-highspeed", baseUrl: "https://api.moonshot.ai/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-kimi-kimi-k3", organizationId: org, name: "Kimi K3", providerType: "kimi", apiKeyHint: "sk-mo...E_ME", modelId: "kimi-k3", baseUrl: "https://api.moonshot.ai/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    // ─── mimo (15 models, 0 active) ───
    { id: "provider-mimo-mimo-7b", organizationId: org, name: "Xiaomi MiMo-7B", providerType: "mimo", apiKeyHint: "mimo-...E_ME", modelId: "mimo-7b", baseUrl: "https://api.xiaomimimo.com/v1", modelConfig: { temperature: 0.7, maxTokens: 4096, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-mimo-mimo-7b-0321", organizationId: org, name: "Xiaomi MiMo-7B-0321", providerType: "mimo", apiKeyHint: "mimo-...E_ME", modelId: "mimo-7b-0321", baseUrl: "https://api.xiaomimimo.com/v1", modelConfig: { temperature: 0.7, maxTokens: 4096, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-mimo-mimo-v2-flash", organizationId: org, name: "Xiaomi MiMo-V2-Flash", providerType: "mimo", apiKeyHint: "mimo-...E_ME", modelId: "mimo-v2-flash", baseUrl: "https://api.xiaomimimo.com/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-mimo-mimo-v2-omni", organizationId: org, name: "Xiaomi MiMo-V2-Omni", providerType: "mimo", apiKeyHint: "mimo-...E_ME", modelId: "mimo-v2-omni", baseUrl: "https://api.xiaomimimo.com/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-mimo-mimo-v2-pro", organizationId: org, name: "Xiaomi MiMo-V2-Pro", providerType: "mimo", apiKeyHint: "mimo-...E_ME", modelId: "mimo-v2-pro", baseUrl: "https://api.xiaomimimo.com/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-mimo-mimo-v2-tts", organizationId: org, name: "Xiaomi MiMo-V2-TTS", providerType: "mimo", apiKeyHint: "mimo-...E_ME", modelId: "mimo-v2-tts", baseUrl: "https://api.xiaomimimo.com/v1", modelConfig: { temperature: 0.7, maxTokens: 4096, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-mimo-mimo-v2-5", organizationId: org, name: "Xiaomi MiMo-V2.5", providerType: "mimo", apiKeyHint: "mimo-...E_ME", modelId: "mimo-v2.5", baseUrl: "https://api.xiaomimimo.com/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-mimo-mimo-v2-5-lite", organizationId: org, name: "Xiaomi MiMo-V2.5 Lite", providerType: "mimo", apiKeyHint: "mimo-...E_ME", modelId: "mimo-v2.5-lite", baseUrl: "https://api.xiaomimimo.com/v1", modelConfig: { temperature: 0.7, maxTokens: 4096, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-mimo-mimo-v2-5-pro", organizationId: org, name: "Xiaomi MiMo-V2.5 Pro", providerType: "mimo", apiKeyHint: "mimo-...E_ME", modelId: "mimo-v2.5-pro", baseUrl: "https://api.xiaomimimo.com/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-mimo-mimo-v2-6", organizationId: org, name: "Xiaomi MiMo-V2.6", providerType: "mimo", apiKeyHint: "mimo-...E_ME", modelId: "mimo-v2.6", baseUrl: "https://api.xiaomimimo.com/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-mimo-mimo-v2-6-flash", organizationId: org, name: "Xiaomi MiMo-V2.6 Flash", providerType: "mimo", apiKeyHint: "mimo-...E_ME", modelId: "mimo-v2.6-flash", baseUrl: "https://api.xiaomimimo.com/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-mimo-mimo-v2-6-lite", organizationId: org, name: "Xiaomi MiMo-V2.6 Lite", providerType: "mimo", apiKeyHint: "mimo-...E_ME", modelId: "mimo-v2.6-lite", baseUrl: "https://api.xiaomimimo.com/v1", modelConfig: { temperature: 0.7, maxTokens: 4096, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-mimo-mimo-v2-6-pro", organizationId: org, name: "Xiaomi MiMo-V2.6 Pro", providerType: "mimo", apiKeyHint: "mimo-...E_ME", modelId: "mimo-v2.6-pro", baseUrl: "https://api.xiaomimimo.com/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-mimo-mimo-v2-6-pro-ultraspeed", organizationId: org, name: "Xiaomi MiMo-V2.6 Pro UltraSpeed", providerType: "mimo", apiKeyHint: "mimo-...E_ME", modelId: "mimo-v2.6-pro-ultraspeed", baseUrl: "https://api.xiaomimimo.com/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-mimo-mimo-vl-7b", organizationId: org, name: "Xiaomi MiMo-VL-7B", providerType: "mimo", apiKeyHint: "mimo-...E_ME", modelId: "mimo-vl-7b", baseUrl: "https://api.xiaomimimo.com/v1", modelConfig: { temperature: 0.7, maxTokens: 4096, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    // ─── mistral (10 models, 0 active) ───
    { id: "provider-mistral-codestral-2508", organizationId: org, name: "Mistral Codestral (25.08)", providerType: "mistral", apiKeyHint: "sk-mi...E_ME", modelId: "codestral-2508", baseUrl: "https://api.mistral.ai/v1", modelConfig: { temperature: 0.5, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-mistral-codestral-2512", organizationId: org, name: "Mistral Codestral 3", providerType: "mistral", apiKeyHint: "sk-mi...E_ME", modelId: "codestral-2512", baseUrl: "https://api.mistral.ai/v1", modelConfig: { temperature: 0.5, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-mistral-ministral-14b-2512", organizationId: org, name: "Mistral Ministral 3 14B", providerType: "mistral", apiKeyHint: "sk-mi...E_ME", modelId: "ministral-14b-2512", baseUrl: "https://api.mistral.ai/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-mistral-ministral-3b-2512", organizationId: org, name: "Mistral Ministral 3 3B", providerType: "mistral", apiKeyHint: "sk-mi...E_ME", modelId: "ministral-3b-2512", baseUrl: "https://api.mistral.ai/v1", modelConfig: { temperature: 0.7, maxTokens: 4096, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-mistral-ministral-8b-2512", organizationId: org, name: "Mistral Ministral 3 8B", providerType: "mistral", apiKeyHint: "sk-mi...E_ME", modelId: "ministral-8b-2512", baseUrl: "https://api.mistral.ai/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-mistral-mistral-large-2512", organizationId: org, name: "Mistral Large 3", providerType: "mistral", apiKeyHint: "sk-mi...E_ME", modelId: "mistral-large-2512", baseUrl: "https://api.mistral.ai/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-mistral-mistral-large-2601", organizationId: org, name: "Mistral Large 3.1", providerType: "mistral", apiKeyHint: "sk-mi...E_ME", modelId: "mistral-large-2601", baseUrl: "https://api.mistral.ai/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-mistral-mistral-medium-2604", organizationId: org, name: "Mistral Medium 3.5", providerType: "mistral", apiKeyHint: "sk-mi...E_ME", modelId: "mistral-medium-2604", baseUrl: "https://api.mistral.ai/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-mistral-mistral-small-2603", organizationId: org, name: "Mistral Small 4", providerType: "mistral", apiKeyHint: "sk-mi...E_ME", modelId: "mistral-small-2603", baseUrl: "https://api.mistral.ai/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-mistral-mistral-small-2606", organizationId: org, name: "Mistral Small 4.1", providerType: "mistral", apiKeyHint: "sk-mi...E_ME", modelId: "mistral-small-2606", baseUrl: "https://api.mistral.ai/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    // ─── nvidia (6 models, 0 active) ───
    { id: "provider-nvidia-deepseek-ai-deepseek-r1", organizationId: org, name: "NVIDIA DeepSeek R1", providerType: "nvidia", apiKeyHint: "nvapi...E_ME", modelId: "deepseek-ai/deepseek-r1", baseUrl: "https://integrate.api.nvidia.com/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-nvidia-deepseek-ai-deepseek-v4-1-flash", organizationId: org, name: "NVIDIA DeepSeek V4.1 Flash", providerType: "nvidia", apiKeyHint: "nvapi...E_ME", modelId: "deepseek-ai/deepseek-v4.1-flash", baseUrl: "https://integrate.api.nvidia.com/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-nvidia-meta-llama-3-3-70b-instruct", organizationId: org, name: "NVIDIA Llama 3.3 70B Instruct", providerType: "nvidia", apiKeyHint: "nvapi...E_ME", modelId: "meta/llama-3.3-70b-instruct", baseUrl: "https://integrate.api.nvidia.com/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-nvidia-nvidia-llama-3-3-nemotron-super-49b-v1", organizationId: org, name: "NVIDIA Nemotron Super 49B", providerType: "nvidia", apiKeyHint: "nvapi...E_ME", modelId: "nvidia/llama-3.3-nemotron-super-49b-v1", baseUrl: "https://integrate.api.nvidia.com/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-nvidia-nvidia-nemotron-3-super-120b-a12b", organizationId: org, name: "NVIDIA Nemotron 3 Super 120B", providerType: "nvidia", apiKeyHint: "nvapi...E_ME", modelId: "nvidia/nemotron-3-super-120b-a12b", baseUrl: "https://integrate.api.nvidia.com/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-nvidia-nvidia-nemotron-3-ultra-550b-a55b", organizationId: org, name: "NVIDIA Nemotron 3 Ultra 550B", providerType: "nvidia", apiKeyHint: "nvapi...E_ME", modelId: "nvidia/nemotron-3-ultra-550b-a55b", baseUrl: "https://integrate.api.nvidia.com/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    // ─── ollama (16 models, 0 active) ───
    { id: "provider-ollama-deepseek-r1-32b", organizationId: org, name: "Ollama DeepSeek R1 32B", providerType: "ollama", apiKeyHint: "ollam...E_ME", modelId: "deepseek-r1:32b", baseUrl: "http://localhost:11434/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-ollama-deepseek-r1-70b", organizationId: org, name: "Ollama DeepSeek R1 70B", providerType: "ollama", apiKeyHint: "ollam...E_ME", modelId: "deepseek-r1:70b", baseUrl: "http://localhost:11434/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-ollama-gemma3-27b", organizationId: org, name: "Ollama Gemma 3 27B", providerType: "ollama", apiKeyHint: "ollam...E_ME", modelId: "gemma3:27b", baseUrl: "http://localhost:11434/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-ollama-gemma4-12b", organizationId: org, name: "Ollama Gemma 4 12B", providerType: "ollama", apiKeyHint: "ollam...E_ME", modelId: "gemma4:12b", baseUrl: "http://localhost:11434/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-ollama-gemma4-26b", organizationId: org, name: "Ollama Gemma 4 26B", providerType: "ollama", apiKeyHint: "ollam...E_ME", modelId: "gemma4:26b", baseUrl: "http://localhost:11434/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-ollama-gpt-oss-20b", organizationId: org, name: "Ollama gpt-oss 20B", providerType: "ollama", apiKeyHint: "ollam...E_ME", modelId: "gpt-oss:20b", baseUrl: "http://localhost:11434/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-ollama-granite4-3b", organizationId: org, name: "Ollama Granite 4 3B", providerType: "ollama", apiKeyHint: "ollam...E_ME", modelId: "granite4:3b", baseUrl: "http://localhost:11434/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-ollama-llama3-3-70b", organizationId: org, name: "Ollama Llama 3.3 70B", providerType: "ollama", apiKeyHint: "ollam...E_ME", modelId: "llama3.3:70b", baseUrl: "http://localhost:11434/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-ollama-llama4-maverick", organizationId: org, name: "Ollama Llama 4 Maverick", providerType: "ollama", apiKeyHint: "ollam...E_ME", modelId: "llama4:maverick", baseUrl: "http://localhost:11434/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-ollama-llama4-scout", organizationId: org, name: "Ollama Llama 4 Scout", providerType: "ollama", apiKeyHint: "ollam...E_ME", modelId: "llama4:scout", baseUrl: "http://localhost:11434/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-ollama-mistral-small-24b", organizationId: org, name: "Ollama Mistral Small 24B", providerType: "ollama", apiKeyHint: "ollam...E_ME", modelId: "mistral-small:24b", baseUrl: "http://localhost:11434/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-ollama-phi4-14b", organizationId: org, name: "Ollama Phi-4 14B", providerType: "ollama", apiKeyHint: "ollam...E_ME", modelId: "phi4:14b", baseUrl: "http://localhost:11434/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-ollama-qwen3-5-27b", organizationId: org, name: "Ollama Qwen3.5 27B", providerType: "ollama", apiKeyHint: "ollam...E_ME", modelId: "qwen3.5:27b", baseUrl: "http://localhost:11434/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-ollama-qwen3-6-27b", organizationId: org, name: "Ollama Qwen3.6 27B", providerType: "ollama", apiKeyHint: "ollam...E_ME", modelId: "qwen3.6:27b", baseUrl: "http://localhost:11434/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-ollama-qwen3-8-27b", organizationId: org, name: "Ollama Qwen3.8 27B", providerType: "ollama", apiKeyHint: "ollam...E_ME", modelId: "qwen3.8:27b", baseUrl: "http://localhost:11434/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-ollama-qwen3-32b", organizationId: org, name: "Ollama Qwen3 32B", providerType: "ollama", apiKeyHint: "ollam...E_ME", modelId: "qwen3:32b", baseUrl: "http://localhost:11434/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    // ─── openai (17 models, 0 active) ───
    { id: "provider-openai-gpt-4-1", organizationId: org, name: "OpenAI GPT-4.1", providerType: "openai", apiKeyHint: "sk-CO...E_ME", modelId: "gpt-4.1", baseUrl: "https://api.openai.com/v1", modelConfig: { temperature: 0.8, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openai-gpt-4-1-mini", organizationId: org, name: "OpenAI GPT-4.1 Mini", providerType: "openai", apiKeyHint: "sk-CO...E_ME", modelId: "gpt-4.1-mini", baseUrl: "https://api.openai.com/v1", modelConfig: { temperature: 0.8, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openai-gpt-5", organizationId: org, name: "OpenAI GPT-5", providerType: "openai", apiKeyHint: "sk-CO...E_ME", modelId: "gpt-5", baseUrl: "https://api.openai.com/v1", modelConfig: { temperature: 0.8, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openai-gpt-5-4", organizationId: org, name: "OpenAI GPT-5.4", providerType: "openai", apiKeyHint: "sk-CO...E_ME", modelId: "gpt-5.4", baseUrl: "https://api.openai.com/v1", modelConfig: { temperature: 0.8, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openai-gpt-5-4-mini", organizationId: org, name: "OpenAI GPT-5.4 Mini", providerType: "openai", apiKeyHint: "sk-CO...E_ME", modelId: "gpt-5.4-mini", baseUrl: "https://api.openai.com/v1", modelConfig: { temperature: 0.8, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openai-gpt-5-4-nano", organizationId: org, name: "OpenAI GPT-5.4 Nano", providerType: "openai", apiKeyHint: "sk-CO...E_ME", modelId: "gpt-5.4-nano", baseUrl: "https://api.openai.com/v1", modelConfig: { temperature: 0.8, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openai-gpt-5-4-pro", organizationId: org, name: "OpenAI GPT-5.4 Pro", providerType: "openai", apiKeyHint: "sk-CO...E_ME", modelId: "gpt-5.4-pro", baseUrl: "https://api.openai.com/v1", modelConfig: { temperature: 0.8, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openai-gpt-5-5", organizationId: org, name: "OpenAI GPT-5.5", providerType: "openai", apiKeyHint: "sk-CO...E_ME", modelId: "gpt-5.5", baseUrl: "https://api.openai.com/v1", modelConfig: { temperature: 0.8, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openai-gpt-5-6", organizationId: org, name: "OpenAI GPT-5.6", providerType: "openai", apiKeyHint: "sk-CO...E_ME", modelId: "gpt-5.6", baseUrl: "https://api.openai.com/v1", modelConfig: { temperature: 0.8, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openai-gpt-5-6-luna", organizationId: org, name: "OpenAI GPT-5.6 Luna", providerType: "openai", apiKeyHint: "sk-CO...E_ME", modelId: "gpt-5.6-luna", baseUrl: "https://api.openai.com/v1", modelConfig: { temperature: 0.8, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openai-gpt-5-6-sol", organizationId: org, name: "OpenAI GPT-5.6 Sol", providerType: "openai", apiKeyHint: "sk-CO...E_ME", modelId: "gpt-5.6-sol", baseUrl: "https://api.openai.com/v1", modelConfig: { temperature: 0.8, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openai-gpt-5-6-terra", organizationId: org, name: "OpenAI GPT-5.6 Terra", providerType: "openai", apiKeyHint: "sk-CO...E_ME", modelId: "gpt-5.6-terra", baseUrl: "https://api.openai.com/v1", modelConfig: { temperature: 0.8, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openai-gpt-6-astra", organizationId: org, name: "OpenAI GPT-6 Astra", providerType: "openai", apiKeyHint: "sk-CO...E_ME", modelId: "gpt-6-astra", baseUrl: "https://api.openai.com/v1", modelConfig: { temperature: 0.8, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openai-gpt-6-luna", organizationId: org, name: "OpenAI GPT-6 Luna", providerType: "openai", apiKeyHint: "sk-CO...E_ME", modelId: "gpt-6-luna", baseUrl: "https://api.openai.com/v1", modelConfig: { temperature: 0.8, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openai-gpt-6-sol", organizationId: org, name: "OpenAI GPT-6 Sol", providerType: "openai", apiKeyHint: "sk-CO...E_ME", modelId: "gpt-6-sol", baseUrl: "https://api.openai.com/v1", modelConfig: { temperature: 0.8, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openai-o3", organizationId: org, name: "OpenAI o3", providerType: "openai", apiKeyHint: "sk-CO...E_ME", modelId: "o3", baseUrl: "https://api.openai.com/v1", modelConfig: { temperature: 0.8, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openai-o4-mini", organizationId: org, name: "OpenAI o4 Mini", providerType: "openai", apiKeyHint: "sk-CO...E_ME", modelId: "o4-mini", baseUrl: "https://api.openai.com/v1", modelConfig: { temperature: 0.8, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    // ─── openrouter (23 models, 0 active) ───
    { id: "provider-openrouter-anthropic-claude-fable-1", organizationId: org, name: "OpenRouter Claude Fable 1", providerType: "openrouter", apiKeyHint: "sk-or...E_ME", modelId: "anthropic/claude-fable-1", baseUrl: "https://openrouter.ai/api/v1", modelConfig: { temperature: 0.7, maxTokens: 65536, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openrouter-anthropic-claude-opus-4-8", organizationId: org, name: "OpenRouter Claude Opus 4.8", providerType: "openrouter", apiKeyHint: "sk-or...E_ME", modelId: "anthropic/claude-opus-4-8", baseUrl: "https://openrouter.ai/api/v1", modelConfig: { temperature: 0.7, maxTokens: 65536, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openrouter-anthropic-claude-opus-5-5", organizationId: org, name: "OpenRouter Claude Opus 5.5", providerType: "openrouter", apiKeyHint: "sk-or...E_ME", modelId: "anthropic/claude-opus-5.5", baseUrl: "https://openrouter.ai/api/v1", modelConfig: { temperature: 0.7, maxTokens: 65536, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openrouter-anthropic-claude-sonnet-4-7", organizationId: org, name: "OpenRouter Claude Sonnet 4.7", providerType: "openrouter", apiKeyHint: "sk-or...E_ME", modelId: "anthropic/claude-sonnet-4-7", baseUrl: "https://openrouter.ai/api/v1", modelConfig: { temperature: 0.7, maxTokens: 65536, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openrouter-anthropic-claude-sonnet-5", organizationId: org, name: "OpenRouter Claude Sonnet 5", providerType: "openrouter", apiKeyHint: "sk-or...E_ME", modelId: "anthropic/claude-sonnet-5", baseUrl: "https://openrouter.ai/api/v1", modelConfig: { temperature: 0.7, maxTokens: 65536, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openrouter-deepseek-deepseek-v4-flash", organizationId: org, name: "OpenRouter DeepSeek V4 Flash", providerType: "openrouter", apiKeyHint: "sk-or...E_ME", modelId: "deepseek/deepseek-v4-flash", baseUrl: "https://openrouter.ai/api/v1", modelConfig: { temperature: 0.7, maxTokens: 65536, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openrouter-deepseek-deepseek-v4-1-pro", organizationId: org, name: "OpenRouter DeepSeek V4.1 Pro", providerType: "openrouter", apiKeyHint: "sk-or...E_ME", modelId: "deepseek/deepseek-v4.1-pro", baseUrl: "https://openrouter.ai/api/v1", modelConfig: { temperature: 0.7, maxTokens: 65536, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openrouter-google-gemini-3-6-flash", organizationId: org, name: "OpenRouter Gemini 3.6 Flash", providerType: "openrouter", apiKeyHint: "sk-or...E_ME", modelId: "google/gemini-3.6-flash", baseUrl: "https://openrouter.ai/api/v1", modelConfig: { temperature: 0.7, maxTokens: 65536, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openrouter-google-gemini-3-6-pro-preview", organizationId: org, name: "OpenRouter Gemini 3.6 Pro", providerType: "openrouter", apiKeyHint: "sk-or...E_ME", modelId: "google/gemini-3.6-pro-preview", baseUrl: "https://openrouter.ai/api/v1", modelConfig: { temperature: 0.7, maxTokens: 65536, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openrouter-meta-llama-llama-4-maverick", organizationId: org, name: "OpenRouter Llama 4 Maverick", providerType: "openrouter", apiKeyHint: "sk-or...E_ME", modelId: "meta-llama/llama-4-maverick", baseUrl: "https://openrouter.ai/api/v1", modelConfig: { temperature: 0.7, maxTokens: 65536, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openrouter-mistralai-mistral-medium-2508", organizationId: org, name: "OpenRouter Mistral Medium 3.1", providerType: "openrouter", apiKeyHint: "sk-or...E_ME", modelId: "mistralai/mistral-medium-2508", baseUrl: "https://openrouter.ai/api/v1", modelConfig: { temperature: 0.7, maxTokens: 65536, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openrouter-moonshotai-kimi-k2-6", organizationId: org, name: "OpenRouter Kimi K2.6", providerType: "openrouter", apiKeyHint: "sk-or...E_ME", modelId: "moonshotai/kimi-k2.6", baseUrl: "https://openrouter.ai/api/v1", modelConfig: { temperature: 0.7, maxTokens: 65536, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openrouter-openai-gpt-5-5-pro", organizationId: org, name: "OpenRouter GPT-5.5 Pro", providerType: "openrouter", apiKeyHint: "sk-or...E_ME", modelId: "openai/gpt-5.5-pro", baseUrl: "https://openrouter.ai/api/v1", modelConfig: { temperature: 0.7, maxTokens: 65536, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openrouter-openai-gpt-5-6-pro", organizationId: org, name: "OpenRouter GPT-5.6 Pro", providerType: "openrouter", apiKeyHint: "sk-or...E_ME", modelId: "openai/gpt-5.6-pro", baseUrl: "https://openrouter.ai/api/v1", modelConfig: { temperature: 0.7, maxTokens: 65536, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openrouter-openai-gpt-6-astra", organizationId: org, name: "OpenRouter GPT-6 Astra", providerType: "openrouter", apiKeyHint: "sk-or...E_ME", modelId: "openai/gpt-6-astra", baseUrl: "https://openrouter.ai/api/v1", modelConfig: { temperature: 0.7, maxTokens: 65536, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openrouter-openai-gpt-6-astra-pro", organizationId: org, name: "OpenRouter GPT-6 Astra Pro", providerType: "openrouter", apiKeyHint: "sk-or...E_ME", modelId: "openai/gpt-6-astra-pro", baseUrl: "https://openrouter.ai/api/v1", modelConfig: { temperature: 0.7, maxTokens: 65536, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openrouter-openai-gpt-6-sol", organizationId: org, name: "OpenRouter GPT-6 Sol", providerType: "openrouter", apiKeyHint: "sk-or...E_ME", modelId: "openai/gpt-6-sol", baseUrl: "https://openrouter.ai/api/v1", modelConfig: { temperature: 0.7, maxTokens: 65536, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openrouter-openai-gpt-6-sol-pro", organizationId: org, name: "OpenRouter GPT-6 Sol Pro", providerType: "openrouter", apiKeyHint: "sk-or...E_ME", modelId: "openai/gpt-6-sol-pro", baseUrl: "https://openrouter.ai/api/v1", modelConfig: { temperature: 0.7, maxTokens: 65536, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openrouter-qwen-qwen3-7-max-preview", organizationId: org, name: "OpenRouter Qwen3.7 Max", providerType: "openrouter", apiKeyHint: "sk-or...E_ME", modelId: "qwen/qwen3.7-max-preview", baseUrl: "https://openrouter.ai/api/v1", modelConfig: { temperature: 0.7, maxTokens: 65536, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openrouter-x-ai-grok-4-20-0309", organizationId: org, name: "OpenRouter Grok 4.20", providerType: "openrouter", apiKeyHint: "sk-or...E_ME", modelId: "x-ai/grok-4.20-0309", baseUrl: "https://openrouter.ai/api/v1", modelConfig: { temperature: 0.7, maxTokens: 65536, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openrouter-x-ai-grok-4-7", organizationId: org, name: "OpenRouter Grok 4.7", providerType: "openrouter", apiKeyHint: "sk-or...E_ME", modelId: "x-ai/grok-4.7", baseUrl: "https://openrouter.ai/api/v1", modelConfig: { temperature: 0.7, maxTokens: 65536, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openrouter-z-ai-glm-5-3-flashx", organizationId: org, name: "OpenRouter GLM-5.3 FlashX", providerType: "openrouter", apiKeyHint: "sk-or...E_ME", modelId: "z-ai/glm-5.3-flashx", baseUrl: "https://openrouter.ai/api/v1", modelConfig: { temperature: 0.7, maxTokens: 65536, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-openrouter-zhipu-glm-5-3", organizationId: org, name: "OpenRouter GLM-5.3", providerType: "openrouter", apiKeyHint: "sk-or...E_ME", modelId: "zhipu/glm-5.3", baseUrl: "https://openrouter.ai/api/v1", modelConfig: { temperature: 0.7, maxTokens: 65536, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    // ─── perplexity (4 models, 0 active) ───
    { id: "provider-perplexity-sonar", organizationId: org, name: "Perplexity Sonar", providerType: "perplexity", apiKeyHint: "pplx-...E_ME", modelId: "sonar", baseUrl: "https://api.perplexity.ai", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-perplexity-sonar-deep-research", organizationId: org, name: "Perplexity Sonar Deep Research", providerType: "perplexity", apiKeyHint: "pplx-...E_ME", modelId: "sonar-deep-research", baseUrl: "https://api.perplexity.ai", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-perplexity-sonar-pro", organizationId: org, name: "Perplexity Sonar Pro", providerType: "perplexity", apiKeyHint: "pplx-...E_ME", modelId: "sonar-pro", baseUrl: "https://api.perplexity.ai", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-perplexity-sonar-reasoning-pro", organizationId: org, name: "Perplexity Sonar Reasoning Pro", providerType: "perplexity", apiKeyHint: "pplx-...E_ME", modelId: "sonar-reasoning-pro", baseUrl: "https://api.perplexity.ai", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    // ─── qwen (18 models, 0 active) ───
    { id: "provider-qwen-qwen3-max", organizationId: org, name: "Alibaba Qwen3 Max", providerType: "qwen", apiKeyHint: "sk-CO...E_ME", modelId: "qwen3-max", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-qwen-qwen3-5-122b-a10b", organizationId: org, name: "Alibaba Qwen3.5 122B A10B", providerType: "qwen", apiKeyHint: "sk-CO...E_ME", modelId: "qwen3.5-122b-a10b", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-qwen-qwen3-5-27b", organizationId: org, name: "Alibaba Qwen3.5 27B", providerType: "qwen", apiKeyHint: "sk-CO...E_ME", modelId: "qwen3.5-27b", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-qwen-qwen3-5-35b-a3b", organizationId: org, name: "Alibaba Qwen3.5 35B A3B", providerType: "qwen", apiKeyHint: "sk-CO...E_ME", modelId: "qwen3.5-35b-a3b", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-qwen-qwen3-5-9b", organizationId: org, name: "Alibaba Qwen3.5 9B", providerType: "qwen", apiKeyHint: "sk-CO...E_ME", modelId: "qwen3.5-9b", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-qwen-qwen3-5-plus", organizationId: org, name: "Alibaba Qwen3.5 Plus", providerType: "qwen", apiKeyHint: "sk-CO...E_ME", modelId: "qwen3.5-plus", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-qwen-qwen3-6-122b-a10b", organizationId: org, name: "Alibaba Qwen3.6 122B A10B", providerType: "qwen", apiKeyHint: "sk-CO...E_ME", modelId: "qwen3.6-122b-a10b", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-qwen-qwen3-6-27b", organizationId: org, name: "Alibaba Qwen3.6 27B", providerType: "qwen", apiKeyHint: "sk-CO...E_ME", modelId: "qwen3.6-27b", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-qwen-qwen3-6-35b-a3b", organizationId: org, name: "Alibaba Qwen3.6 35B A3B", providerType: "qwen", apiKeyHint: "sk-CO...E_ME", modelId: "qwen3.6-35b-a3b", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-qwen-qwen3-6-flash", organizationId: org, name: "Alibaba Qwen3.6 Flash", providerType: "qwen", apiKeyHint: "sk-CO...E_ME", modelId: "qwen3.6-flash", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-qwen-qwen3-6-max-preview", organizationId: org, name: "Alibaba Qwen3.6 Max Preview", providerType: "qwen", apiKeyHint: "sk-CO...E_ME", modelId: "qwen3.6-max-preview", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-qwen-qwen3-6-plus", organizationId: org, name: "Alibaba Qwen3.6 Plus", providerType: "qwen", apiKeyHint: "sk-CO...E_ME", modelId: "qwen3.6-plus", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-qwen-qwen3-7-flash", organizationId: org, name: "Alibaba Qwen3.7 Flash", providerType: "qwen", apiKeyHint: "sk-CO...E_ME", modelId: "qwen3.7-flash", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-qwen-qwen3-7-max", organizationId: org, name: "Alibaba Qwen3.7 Max", providerType: "qwen", apiKeyHint: "sk-CO...E_ME", modelId: "qwen3.7-max", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-qwen-qwen3-7-max-preview", organizationId: org, name: "Alibaba Qwen3.7 Max Preview", providerType: "qwen", apiKeyHint: "sk-CO...E_ME", modelId: "qwen3.7-max-preview", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-qwen-qwen3-7-plus", organizationId: org, name: "Alibaba Qwen3.7 Plus", providerType: "qwen", apiKeyHint: "sk-CO...E_ME", modelId: "qwen3.7-plus", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-qwen-qwen3-8-flash", organizationId: org, name: "Alibaba Qwen3.8 Flash", providerType: "qwen", apiKeyHint: "sk-CO...E_ME", modelId: "qwen3.8-flash", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-qwen-qwen3-8-max", organizationId: org, name: "Alibaba Qwen3.8 Max", providerType: "qwen", apiKeyHint: "sk-CO...E_ME", modelId: "qwen3.8-max", baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    // ─── together (7 models, 0 active) ───
    { id: "provider-together-qwen-qwen3-7-max", organizationId: org, name: "Together Qwen3.7 Max", providerType: "together", apiKeyHint: "toget...E_ME", modelId: "Qwen/Qwen3.7-Max", baseUrl: "https://api.together.xyz/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-together-qwen-qwen3-8-2-4t-a95b", organizationId: org, name: "Together Qwen3.8 2.4T A95B", providerType: "together", apiKeyHint: "toget...E_ME", modelId: "Qwen/Qwen3.8-2.4T-A95B", baseUrl: "https://api.together.xyz/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-together-deepseek-ai-deepseek-v4-pro-0813", organizationId: org, name: "Together DeepSeek V4 Pro", providerType: "together", apiKeyHint: "toget...E_ME", modelId: "deepseek-ai/DeepSeek-V4-Pro-0813", baseUrl: "https://api.together.xyz/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-together-deepseek-ai-deepseek-v4-1-flash", organizationId: org, name: "Together DeepSeek V4.1 Flash", providerType: "together", apiKeyHint: "toget...E_ME", modelId: "deepseek-ai/DeepSeek-V4.1-Flash", baseUrl: "https://api.together.xyz/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-together-meta-llama-llama-3-3-70b-instruct-turbo", organizationId: org, name: "Together Llama 3.3 70B Turbo", providerType: "together", apiKeyHint: "toget...E_ME", modelId: "meta-llama/Llama-3.3-70B-Instruct-Turbo", baseUrl: "https://api.together.xyz/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-together-moonshotai-kimi-k3", organizationId: org, name: "Together Kimi K3", providerType: "together", apiKeyHint: "toget...E_ME", modelId: "moonshotai/Kimi-K3", baseUrl: "https://api.together.xyz/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-together-zai-org-glm-5-3", organizationId: org, name: "Together GLM-5.3", providerType: "together", apiKeyHint: "toget...E_ME", modelId: "zai-org/GLM-5.3", baseUrl: "https://api.together.xyz/v1", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    // ─── zhipu (17 models, 0 active) ───
    { id: "provider-zhipu-glm-4", organizationId: org, name: "Zhipu GLM-4", providerType: "zhipu", apiKeyHint: "zhipu...E_ME", modelId: "glm-4", baseUrl: "https://open.bigmodel.cn/api/paas/v4", modelConfig: { temperature: 0.7, maxTokens: 4096, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-zhipu-glm-4-flash", organizationId: org, name: "Zhipu GLM-4 Flash", providerType: "zhipu", apiKeyHint: "zhipu...E_ME", modelId: "glm-4-flash", baseUrl: "https://open.bigmodel.cn/api/paas/v4", modelConfig: { temperature: 0.7, maxTokens: 4096, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-zhipu-glm-4-5", organizationId: org, name: "Zhipu GLM-4.5", providerType: "zhipu", apiKeyHint: "zhipu...E_ME", modelId: "glm-4.5", baseUrl: "https://open.bigmodel.cn/api/paas/v4", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-zhipu-glm-4-5-air", organizationId: org, name: "Zhipu GLM-4.5 Air", providerType: "zhipu", apiKeyHint: "zhipu...E_ME", modelId: "glm-4.5-air", baseUrl: "https://open.bigmodel.cn/api/paas/v4", modelConfig: { temperature: 0.7, maxTokens: 4096, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-zhipu-glm-4-6", organizationId: org, name: "Zhipu GLM-4.6", providerType: "zhipu", apiKeyHint: "zhipu...E_ME", modelId: "glm-4.6", baseUrl: "https://open.bigmodel.cn/api/paas/v4", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-zhipu-glm-4-7", organizationId: org, name: "Zhipu GLM-4.7", providerType: "zhipu", apiKeyHint: "zhipu...E_ME", modelId: "glm-4.7", baseUrl: "https://open.bigmodel.cn/api/paas/v4", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-zhipu-glm-4-7-flash", organizationId: org, name: "Zhipu GLM-4.7 Flash", providerType: "zhipu", apiKeyHint: "zhipu...E_ME", modelId: "glm-4.7-flash", baseUrl: "https://open.bigmodel.cn/api/paas/v4", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-zhipu-glm-4-7-flashx", organizationId: org, name: "Zhipu GLM-4.7 FlashX", providerType: "zhipu", apiKeyHint: "zhipu...E_ME", modelId: "glm-4.7-flashx", baseUrl: "https://open.bigmodel.cn/api/paas/v4", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-zhipu-glm-5", organizationId: org, name: "Zhipu GLM-5", providerType: "zhipu", apiKeyHint: "zhipu...E_ME", modelId: "glm-5", baseUrl: "https://open.bigmodel.cn/api/paas/v4", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-zhipu-glm-5-turbo", organizationId: org, name: "Zhipu GLM-5 Turbo", providerType: "zhipu", apiKeyHint: "zhipu...E_ME", modelId: "glm-5-turbo", baseUrl: "https://open.bigmodel.cn/api/paas/v4", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-zhipu-glm-5-1", organizationId: org, name: "Zhipu GLM-5.1", providerType: "zhipu", apiKeyHint: "zhipu...E_ME", modelId: "glm-5.1", baseUrl: "https://open.bigmodel.cn/api/paas/v4", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-zhipu-glm-5-1-air", organizationId: org, name: "Zhipu GLM-5.1 Air", providerType: "zhipu", apiKeyHint: "zhipu...E_ME", modelId: "glm-5.1-air", baseUrl: "https://open.bigmodel.cn/api/paas/v4", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-zhipu-glm-5-2", organizationId: org, name: "Zhipu GLM-5.2", providerType: "zhipu", apiKeyHint: "zhipu...E_ME", modelId: "glm-5.2", baseUrl: "https://open.bigmodel.cn/api/paas/v4", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-zhipu-glm-5-2-flash", organizationId: org, name: "Zhipu GLM-5.2 Flash", providerType: "zhipu", apiKeyHint: "zhipu...E_ME", modelId: "glm-5.2-flash", baseUrl: "https://open.bigmodel.cn/api/paas/v4", modelConfig: { temperature: 0.7, maxTokens: 8192, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-zhipu-glm-5-3", organizationId: org, name: "Zhipu GLM-5.3", providerType: "zhipu", apiKeyHint: "zhipu...E_ME", modelId: "glm-5.3", baseUrl: "https://open.bigmodel.cn/api/paas/v4", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-zhipu-glm-5-3-flash", organizationId: org, name: "Zhipu GLM-5.3 Flash", providerType: "zhipu", apiKeyHint: "zhipu...E_ME", modelId: "glm-5.3-flash", baseUrl: "https://open.bigmodel.cn/api/paas/v4", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
    { id: "provider-zhipu-glm-5-3-flashx", organizationId: org, name: "Zhipu GLM-5.3 FlashX", providerType: "zhipu", apiKeyHint: "zhipu...E_ME", modelId: "glm-5.3-flashx", baseUrl: "https://open.bigmodel.cn/api/paas/v4", modelConfig: { temperature: 0.7, maxTokens: 16384, topP: 1, samplingMode: "auto" }, isDefault: false, ...inactive, createdAt: d(30), updatedAt: d(30) },
  ];
}

// Context-specific conversation titles for realistic mock data.
// Partial: contexts without seeded titles are skipped — adding a ContextType
// must never break the build over mock data.
const MOCK_CONVERSATION_TITLES: Partial<Record<ContextType, string[]>> = {
  metrics: METRICS_CONVERSATION_TITLES,
  logs: LOGS_CONVERSATION_TITLES,
  traces: TRACES_CONVERSATION_TITLES,
  alerts: ALERTS_CONVERSATION_TITLES,
  "alert-rules": ALERT_RULES_CONVERSATION_TITLES,
  "infra-overview": INFRA_OVERVIEW_CONVERSATION_TITLES,
  "kubernetes-overview": KUBERNETES_CONVERSATION_TITLES,
  "kubernetes-clusters": KUBERNETES_CONVERSATION_TITLES,
  "kubernetes-namespaces": KUBERNETES_CONVERSATION_TITLES,
  "kubernetes-nodes": KUBERNETES_CONVERSATION_TITLES,
  "kubernetes-pods": KUBERNETES_CONVERSATION_TITLES,
  "kubernetes-deployments": KUBERNETES_CONVERSATION_TITLES,
  "kubernetes-pv": KUBERNETES_CONVERSATION_TITLES,
  "kubernetes-api-server": KUBERNETES_API_SERVER_CONVERSATION_TITLES,
  "kubernetes-coredns": KUBERNETES_COREDNS_CONVERSATION_TITLES,
  agents: AGENTS_CONVERSATION_TITLES,
  uptime: UPTIME_CONVERSATION_TITLES,
  "status-page": STATUS_PAGE_CONVERSATION_TITLES,
  correlations: CORRELATIONS_CONVERSATION_TITLES,
  dashboard: DASHBOARD_CONVERSATION_TITLES,
  exemplars: EXEMPLARS_CONVERSATION_TITLES,
  "infra-cpu": INFRA_CPU_CONVERSATION_TITLES,
  "infra-memory": INFRA_MEMORY_CONVERSATION_TITLES,
  "infra-storage": INFRA_STORAGE_CONVERSATION_TITLES,
  "infra-network": INFRA_NETWORK_CONVERSATION_TITLES,
  "service-map": SERVICE_MAP_CONVERSATION_TITLES,
  "network-map": NETWORK_MAP_CONVERSATION_TITLES,
  reports: REPORTS_CONVERSATION_TITLES,
  iam: IAM_CONVERSATION_TITLES,
  "iam-users": IAM_USERS_CONVERSATION_TITLES,
  "iam-roles": IAM_ROLES_CONVERSATION_TITLES,
  "iam-permissions": IAM_PERMISSIONS_CONVERSATION_TITLES,
  "iam-matrix": IAM_MATRIX_CONVERSATION_TITLES,
  "iam-assignments": IAM_ASSIGNMENTS_CONVERSATION_TITLES,
  tenancy: TENANCY_CONVERSATION_TITLES,
  "tenancy-regions": TENANCY_REGIONS_CONVERSATION_TITLES,
  "tenancy-organizations": TENANCY_ORGANIZATIONS_CONVERSATION_TITLES,
  "tenancy-workspaces": TENANCY_WORKSPACES_CONVERSATION_TITLES,
  "tenancy-tenants": TENANCY_TENANTS_CONVERSATION_TITLES,
  "data-masking": DATA_MASKING_CONVERSATION_TITLES,
  audit: AUDIT_CONVERSATION_TITLES,
  retention: RETENTION_CONVERSATION_TITLES,
  subscription: SUBSCRIPTION_CONVERSATION_TITLES,
  "api-keys": API_KEYS_CONVERSATION_TITLES,
  notifications: NOTIFICATIONS_CONVERSATION_TITLES,
  "system-setup": SYSTEM_SETUP_CONVERSATION_TITLES,
  "system-channels": SYSTEM_CHANNELS_CONVERSATION_TITLES,
  "ai-assistant": AI_ASSISTANT_CONVERSATION_TITLES,
  "account-profile": ACCOUNT_PROFILE_CONVERSATION_TITLES,
  "account-security": ACCOUNT_SECURITY_CONVERSATION_TITLES,
  "account-sessions": ACCOUNT_SESSIONS_CONVERSATION_TITLES,
  "account-notifications": ACCOUNT_NOTIFICATIONS_CONVERSATION_TITLES,
  "account-preferences": ACCOUNT_PREFERENCES_CONVERSATION_TITLES,
  "account-organization": ACCOUNT_ORGANIZATION_CONVERSATION_TITLES,
  "anomaly-detection": [
    "Why is CPU spiking on node-01?",
    "Explain the anomaly correlation between CPU and HTTP latency",
    "What caused the memory pressure anomaly?",
    "Show me anomaly trends for the last 24 hours",
  ],
  "corrective-maintenance": [
    "Generate a remediation plan for the current CPU anomaly",
    "What actions are in the latest proposed remediation plan?",
    "Why was the last remediation plan rejected?",
    "Show me completed remediations in the last 7 days",
  ],
  "predictive-maintenance": [
    "Which resources have the highest failure probability?",
    "Explain the health score trend for node-01 over the last 7 days",
    "What is the predicted time to failure for disk storage?",
    "Show me all high-risk predictions for the next 24 hours",
  ],
  "db-monitoring-inventory": [
    "How many database instances are currently offline?",
    "Show me the fleet composition by database type",
    "Which instances are in a degraded state?",
    "What is the distribution of database providers?",
  ],
  "cost-optimization": [
    "What is my total cloud spend this month?",
    "Which services are costing the most?",
    "Show me cost trends across providers",
    "What optimization recommendations are available?",
    "How are my budgets performing?",
  ],
  "db-monitoring-timescaledb": [
    "Show me hypertable compression status",
    "What continuous aggregates are defined?",
    "How are scheduled jobs performing?",
    "What is the TimescaleDB disk usage?",
  ],
  "db-monitoring-aurora": [
    "What is the topology of my Aurora cluster?",
    "Show me Performance Insights for the writer instance",
    "How is the Serverless v2 ACU scaling?",
    "What is the global database replication lag?",
    "Show me recent cluster events",
  ],
  "db-monitoring-mysql": [
    "What is the InnoDB buffer pool hit ratio?",
    "Show me slow queries for the last hour",
    "How is replication lag on my read replicas?",
    "What are the top queries by execution time?",
    "Show me connection pool utilization",
  ],
  "db-monitoring-clickhouse": [
    "How is the merge performance across tables?",
    "Show me parts count per table",
    "What is the memory usage trend?",
    "Which queries have the highest latency?",
    "Show me replication queue depth",
  ],
  "db-monitoring-mariadb": [
    "What is the InnoDB buffer pool hit ratio?",
    "Show me thread pool utilization",
    "How is replication lag on replicas?",
    "What are the top slow queries?",
    "Show me connection statistics",
  ],
  "db-monitoring-percona": [
    "How is the thread pool performing?",
    "Show me XtraDB engine status",
    "What are the top expensive queries?",
    "How is the Percona Toolkit analysis?",
    "Show me buffer pool statistics",
  ],
  "db-monitoring-sqlite3": [
    "What is the page cache efficiency?",
    "Show me WAL checkpoint statistics",
    "Are there lock contention issues?",
    "What queries are the slowest?",
    "Show me database file size trends",
  ],
  "db-monitoring-mssql": [
    "What is the buffer cache hit ratio?",
    "Show me wait statistics",
    "Which queries are the most expensive?",
    "Are there any deadlocks?",
    "Show me tempdb contention",
  ],
  "db-monitoring-postgresql": [
    "What does pg_stat_statements show?",
    "Show me vacuum and autovacuum status",
    "Which tables have the most bloat?",
    "How are replication slots performing?",
    "What are the cache hit ratios?",
  ],
  "db-monitoring-mongodb-community": [
    "What is the working set size?",
    "Show me page fault rates",
    "How is replication lag across replica set?",
    "Which queries are the slowest?",
    "Show me index efficiency stats",
  ],
  "db-monitoring-mongodb-atlas": [
    "How is connection pooling performing?",
    "Show me index usage statistics",
    "What is the shard distribution?",
    "How is Atlas Search performing?",
    "Show me cluster health metrics",
  ],
  "db-monitoring-aws-rds-mysql": [
    "Show me Performance Insights data",
    "What is the ReplicaLag for read replicas?",
    "How is the EBS BurstBalance?",
    "Were there any failover events?",
    "Show me parameter group recommendations",
  ],
  "db-monitoring-aws-rds-aurora": [
    "What is the cluster topology?",
    "Show me Performance Insights for the writer",
    "How is Serverless ACU scaling?",
    "What is the replication lag?",
    "Show me recent failover events",
  ],
  "db-monitoring-aws-dynamodb": [
    "What is the consumed capacity?",
    "Are there any throttled requests?",
    "Which partitions are hot?",
    "How are GSIs performing?",
    "What is the TTL deletion rate?",
  ],
  "db-monitoring-cockroachdb": [
    "How are ranges distributed?",
    "Show me replica unavailability metrics",
    "How is lease balancing performing?",
    "What are the SQL latency percentiles?",
    "Show me node health status",
  ],
  "db-monitoring-qan": [
    "What are the top slow queries across all databases?",
    "Show me query load distribution by database",
    "Which query fingerprints appear most frequently?",
    "What queries have the highest total execution time?",
    "Show me query optimization opportunities",
  ],
  // Cache Monitoring
  "cache-monitoring-redis": CACHE_REDIS_CONVERSATION_TITLES,
  "cache-monitoring-memcache": CACHE_MEMCACHE_CONVERSATION_TITLES,
  "cache-monitoring-valkey": CACHE_VALKEY_CONVERSATION_TITLES,
  "cache-monitoring-inventory": [],
  // Queueing Monitoring
  "queueing-monitoring-kafka": QUEUEING_KAFKA_CONVERSATION_TITLES,
  "queueing-monitoring-confluent-kafka": CONFLUENT_KAFKA_CONVERSATION_TITLES,
  "queueing-monitoring-rabbitmq": RABBITMQ_CONVERSATION_TITLES,
  "queueing-monitoring-inventory": [],
  // Pub/Sub Monitoring
  "pubsub-monitoring-redis": PUBSUB_REDIS_CONVERSATION_TITLES,
  "pubsub-monitoring-mqtt": PUBSUB_MQTT_CONVERSATION_TITLES,
  "pubsub-monitoring-google": PUBSUB_GOOGLE_CONVERSATION_TITLES,
  // NATS Monitoring
  "messaging-monitoring-nats-core": NATS_CORE_CONVERSATION_TITLES,
  "messaging-monitoring-nats-jetstream": NATS_JETSTREAM_CONVERSATION_TITLES,
  // Kubernetes extended sub-views — reuse Kubernetes titles
  "kubernetes-hpa-vpa": KUBERNETES_CONVERSATION_TITLES,
  "kubernetes-events": KUBERNETES_CONVERSATION_TITLES,
  "kubernetes-services": KUBERNETES_CONVERSATION_TITLES,
  "kubernetes-endpoints": KUBERNETES_CONVERSATION_TITLES,
  "kubernetes-ingress": KUBERNETES_CONVERSATION_TITLES,
  "kubernetes-topology": KUBERNETES_CONVERSATION_TITLES,
  "kubernetes-resource-topology": KUBERNETES_CONVERSATION_TITLES,
  "kubernetes-service-traffic-map": KUBERNETES_CONVERSATION_TITLES,
  "kubernetes-traffic": KUBERNETES_CONVERSATION_TITLES,
  "kubernetes-network-policy": KUBERNETES_CONVERSATION_TITLES,
  "kubernetes-helm-releases": KUBERNETES_CONVERSATION_TITLES,
  // APM extended + Infra Host Map + AI Agents
  "service-dependency-graph": SERVICE_MAP_CONVERSATION_TITLES,
  "traces-red-monitor": TRACES_CONVERSATION_TITLES,
  "infra-host-map": INFRA_OVERVIEW_CONVERSATION_TITLES,
  "ai-agents": DASHBOARD_CONVERSATION_TITLES,
  // Operations / IRM
  "alert-rule-templates": ALERT_RULES_CONVERSATION_TITLES,
  incidents: ALERTS_CONVERSATION_TITLES,
  "operations-events": ALERTS_CONVERSATION_TITLES,
  "rca-reports": ALERTS_CONVERSATION_TITLES,
  postmortems: ALERTS_CONVERSATION_TITLES,
  // Network domain — reuse Network Map titles
  "net-inventory": NETWORK_MAP_CONVERSATION_TITLES,
  "network-overview": NETWORK_MAP_CONVERSATION_TITLES,
  "network-infrastructure": NETWORK_MAP_CONVERSATION_TITLES,
  "network-devices": NETWORK_MAP_CONVERSATION_TITLES,
  "network-discovery": NETWORK_MAP_CONVERSATION_TITLES,
  "network-sla": NETWORK_MAP_CONVERSATION_TITLES,
  "network-snmp-traps": NETWORK_MAP_CONVERSATION_TITLES,
  "network-firewall": NETWORK_MAP_CONVERSATION_TITLES,
  "network-firewall-threats": NETWORK_MAP_CONVERSATION_TITLES,
  "network-firewall-rules": NETWORK_MAP_CONVERSATION_TITLES,
  "network-traffic": NETWORK_MAP_CONVERSATION_TITLES,
  // OT Industrial — reuse Network Map titles
  "ot-industrial": NETWORK_MAP_CONVERSATION_TITLES,
  "ot-devices": NETWORK_MAP_CONVERSATION_TITLES,
  "ot-assets": NETWORK_MAP_CONVERSATION_TITLES,
  "ot-tags": NETWORK_MAP_CONVERSATION_TITLES,
  "ot-alarms": NETWORK_MAP_CONVERSATION_TITLES,
  "ot-purdue": NETWORK_MAP_CONVERSATION_TITLES,
};

function generateMockConversations(): Conversation[] {
  const conversations: Conversation[] = [];
  const contexts: ContextType[] = Object.keys(
    MOCK_CONVERSATION_TITLES,
  ) as ContextType[];
  let globalIndex = 0;

  contexts.forEach((context) => {
    const titles = MOCK_CONVERSATION_TITLES[context] ?? [];
    titles.forEach((title, titleIndex) => {
      conversations.push({
        id: `conv-${context}-${titleIndex + 1}`,
        title,
        contextType: context,
        messageCount: Math.floor(Math.random() * 15) + 3,
        totalTokensUsed: Math.floor(Math.random() * 8000) + 1000,
        lastMessageAt: new Date(
          Date.now() - globalIndex * 2 * 60 * 60 * 1000,
        ).toISOString(),
        isArchived: globalIndex > 40, // Archive older conversations
        createdAt: new Date(
          Date.now() - globalIndex * 8 * 60 * 60 * 1000,
        ).toISOString(),
      });
      globalIndex++;
    });
  });

  return conversations.sort(
    (a, b) =>
      new Date(b.lastMessageAt || 0).getTime() -
      new Date(a.lastMessageAt || 0).getTime(),
  );
}

// Context-aware mock AI responses using imported mock data files
// This combines all mock data from separate files for cross-context question matching.
// Partial: not every ContextType carries curated mock QA (the union keeps growing
// with new sub-features) — missing contexts fall back via FALLBACK_QA, and the
// cross-context matcher (ALL_MOCK_RESPONSES) still answers them.
const MOCK_AI_RESPONSES: Partial<
  Record<ContextType, { question: string; answer: string }[]>
> = {
  metrics: METRICS_MOCK_DATA,
  logs: LOGS_MOCK_DATA,
  traces: TRACES_MOCK_DATA,
  alerts: ALERTS_MOCK_DATA,
  "alert-rules": ALERT_RULES_MOCK_DATA,
  "infra-overview": [
    ...INFRA_CPU_MOCK_DATA,
    ...INFRA_MEMORY_MOCK_DATA,
    ...INFRA_STORAGE_MOCK_DATA,
    ...INFRA_NETWORK_MOCK_DATA,
  ],
  "kubernetes-overview": KUBERNETES_MOCK_DATA,
  "kubernetes-clusters": KUBERNETES_MOCK_DATA,
  "kubernetes-namespaces": KUBERNETES_MOCK_DATA,
  "kubernetes-nodes": KUBERNETES_MOCK_DATA,
  "kubernetes-pods": KUBERNETES_MOCK_DATA,
  "kubernetes-deployments": KUBERNETES_MOCK_DATA,
  "kubernetes-pv": KUBERNETES_MOCK_DATA,
  "kubernetes-api-server": KUBERNETES_API_SERVER_MOCK_DATA,
  "kubernetes-coredns": KUBERNETES_COREDNS_MOCK_DATA,
  agents: AGENTS_MOCK_DATA,
  uptime: UPTIME_MOCK_DATA,
  "status-page": STATUS_PAGE_MOCK_DATA,
  correlations: CORRELATIONS_MOCK_DATA,
  dashboard: DASHBOARD_MOCK_DATA,
  exemplars: EXEMPLARS_MOCK_DATA,
  "infra-cpu": INFRA_CPU_MOCK_DATA,
  "infra-memory": INFRA_MEMORY_MOCK_DATA,
  "infra-storage": INFRA_STORAGE_MOCK_DATA,
  "infra-network": INFRA_NETWORK_MOCK_DATA,
  "service-map": SERVICE_MAP_MOCK_DATA,
  "network-map": NETWORK_MAP_MOCK_DATA,
  reports: REPORTS_MOCK_DATA,
  iam: IAM_MOCK_DATA,
  tenancy: TENANCY_MOCK_DATA,
  "data-masking": DATA_MASKING_MOCK_DATA,
  audit: AUDIT_MOCK_DATA,
  retention: RETENTION_MOCK_DATA,
  subscription: SUBSCRIPTION_MOCK_DATA,
  "api-keys": API_KEYS_MOCK_DATA,
  notifications: NOTIFICATIONS_MOCK_DATA,
  // IAM sub-feature contexts
  "iam-users": IAM_USERS_MOCK_DATA,
  "iam-roles": IAM_ROLES_MOCK_DATA,
  "iam-permissions": IAM_PERMISSIONS_MOCK_DATA,
  "iam-matrix": IAM_MATRIX_MOCK_DATA,
  "iam-assignments": IAM_ASSIGNMENTS_MOCK_DATA,
  // Tenancy sub-feature contexts
  "tenancy-regions": TENANCY_REGIONS_MOCK_DATA,
  "tenancy-organizations": TENANCY_ORGANIZATIONS_MOCK_DATA,
  "tenancy-workspaces": TENANCY_WORKSPACES_MOCK_DATA,
  "tenancy-tenants": TENANCY_TENANTS_MOCK_DATA,
  // System sub-feature contexts
  "system-setup": SYSTEM_SETUP_MOCK_DATA,
  "system-channels": SYSTEM_CHANNELS_MOCK_DATA,
  "ai-assistant": AI_ASSISTANT_MOCK_DATA,
  // Account sub-feature contexts
  "account-profile": ACCOUNT_PROFILE_MOCK_DATA,
  "account-security": ACCOUNT_SECURITY_MOCK_DATA,
  "account-sessions": ACCOUNT_SESSIONS_MOCK_DATA,
  "account-notifications": ACCOUNT_NOTIFICATIONS_MOCK_DATA,
  "account-preferences": ACCOUNT_PREFERENCES_MOCK_DATA,
  "account-organization": ACCOUNT_ORGANIZATION_MOCK_DATA,
  "anomaly-detection": ANOMALY_DETECTION_MOCK_DATA,
  "corrective-maintenance": CORRECTIVE_MAINTENANCE_MOCK_DATA,
  "predictive-maintenance": PREDICTIVE_MAINTENANCE_MOCK_DATA,
  "db-monitoring-inventory": DB_MONITORING_INVENTORY_MOCK_DATA,
  "cost-optimization": COST_OPTIMIZATION_MOCK_DATA,
  "db-monitoring-timescaledb": DB_MONITORING_TIMESCALEDB_MOCK_DATA,
  "db-monitoring-aurora": DB_MONITORING_AURORA_MOCK_DATA,
  "db-monitoring-mysql": DB_MONITORING_MYSQL_MOCK_DATA,
  "db-monitoring-clickhouse": DB_MONITORING_CLICKHOUSE_MOCK_DATA,
  "db-monitoring-mariadb": DB_MONITORING_MARIADB_MOCK_DATA,
  "db-monitoring-percona": DB_MONITORING_PERCONA_MOCK_DATA,
  "db-monitoring-sqlite3": DB_MONITORING_SQLITE3_MOCK_DATA,
  "db-monitoring-mssql": DB_MONITORING_MSSQL_MOCK_DATA,
  "db-monitoring-postgresql": DB_MONITORING_POSTGRESQL_MOCK_DATA,
  "db-monitoring-mongodb-community": DB_MONITORING_MONGODB_COMMUNITY_MOCK_DATA,
  "db-monitoring-mongodb-atlas": DB_MONITORING_MONGODB_ATLAS_MOCK_DATA,
  "db-monitoring-aws-rds-mysql": DB_MONITORING_AWS_RDS_MYSQL_MOCK_DATA,
  "db-monitoring-aws-rds-aurora": DB_MONITORING_AWS_RDS_AURORA_MOCK_DATA,
  "db-monitoring-aws-dynamodb": DB_MONITORING_AWS_DYNAMODB_MOCK_DATA,
  "db-monitoring-cockroachdb": DB_MONITORING_COCKROACHDB_MOCK_DATA,
  "db-monitoring-qan": DB_MONITORING_QAN_MOCK_DATA,
  // Cache Monitoring
  "cache-monitoring-redis": CACHE_REDIS_MOCK_DATA,
  "cache-monitoring-memcache": CACHE_MEMCACHE_MOCK_DATA,
  "cache-monitoring-valkey": CACHE_VALKEY_MOCK_DATA,
  "cache-monitoring-inventory": [],
  // Queueing Monitoring
  "queueing-monitoring-kafka": QUEUEING_KAFKA_MOCK_DATA,
  "queueing-monitoring-confluent-kafka": CONFLUENT_KAFKA_MOCK_DATA,
  "queueing-monitoring-rabbitmq": RABBITMQ_MOCK_DATA,
  "queueing-monitoring-inventory": [],
  // Pub/Sub Monitoring
  "pubsub-monitoring-redis": PUBSUB_REDIS_MOCK_DATA,
  "pubsub-monitoring-mqtt": PUBSUB_MQTT_MOCK_DATA,
  "pubsub-monitoring-google": PUBSUB_GOOGLE_MOCK_DATA,
  // NATS Monitoring
  "messaging-monitoring-nats-core": NATS_CORE_MOCK_DATA,
  "messaging-monitoring-nats-jetstream": NATS_JETSTREAM_MOCK_DATA,
};

// Guaranteed fallback QA (mock only) — never index Partial records directly.
const FALLBACK_QA = DASHBOARD_MOCK_DATA[0];

// Combine all mock data for cross-context search
const ALL_MOCK_RESPONSES: {
  question: string;
  answer: string;
  context: ContextType;
}[] = [
  ...METRICS_MOCK_DATA.map((m) => ({
    ...m,
    context: "metrics" as ContextType,
  })),
  ...LOGS_MOCK_DATA.map((m) => ({ ...m, context: "logs" as ContextType })),
  ...TRACES_MOCK_DATA.map((m) => ({ ...m, context: "traces" as ContextType })),
  ...ALERTS_MOCK_DATA.map((m) => ({ ...m, context: "alerts" as ContextType })),
  ...ALERT_RULES_MOCK_DATA.map((m) => ({
    ...m,
    context: "alert-rules" as ContextType,
  })),
  ...KUBERNETES_MOCK_DATA.map((m) => ({
    ...m,
    context: "kubernetes-overview" as ContextType,
  })),
  ...AGENTS_MOCK_DATA.map((m) => ({ ...m, context: "agents" as ContextType })),
  ...UPTIME_MOCK_DATA.map((m) => ({ ...m, context: "uptime" as ContextType })),
  ...STATUS_PAGE_MOCK_DATA.map((m) => ({
    ...m,
    context: "status-page" as ContextType,
  })),
  ...CORRELATIONS_MOCK_DATA.map((m) => ({
    ...m,
    context: "correlations" as ContextType,
  })),
  ...DASHBOARD_MOCK_DATA.map((m) => ({
    ...m,
    context: "dashboard" as ContextType,
  })),
  ...EXEMPLARS_MOCK_DATA.map((m) => ({
    ...m,
    context: "exemplars" as ContextType,
  })),
  ...INFRA_CPU_MOCK_DATA.map((m) => ({
    ...m,
    context: "infra-cpu" as ContextType,
  })),
  ...INFRA_MEMORY_MOCK_DATA.map((m) => ({
    ...m,
    context: "infra-memory" as ContextType,
  })),
  ...INFRA_STORAGE_MOCK_DATA.map((m) => ({
    ...m,
    context: "infra-storage" as ContextType,
  })),
  ...INFRA_NETWORK_MOCK_DATA.map((m) => ({
    ...m,
    context: "infra-network" as ContextType,
  })),
  ...SERVICE_MAP_MOCK_DATA.map((m) => ({
    ...m,
    context: "service-map" as ContextType,
  })),
  ...NETWORK_MAP_MOCK_DATA.map((m) => ({
    ...m,
    context: "network-map" as ContextType,
  })),
  ...REPORTS_MOCK_DATA.map((m) => ({
    ...m,
    context: "reports" as ContextType,
  })),
  ...IAM_MOCK_DATA.map((m) => ({
    ...m,
    context: "iam" as ContextType,
  })),
  ...TENANCY_MOCK_DATA.map((m) => ({
    ...m,
    context: "tenancy" as ContextType,
  })),
  ...AUDIT_MOCK_DATA.map((m) => ({
    ...m,
    context: "audit" as ContextType,
  })),
  ...RETENTION_MOCK_DATA.map((m) => ({
    ...m,
    context: "retention" as ContextType,
  })),
  ...SUBSCRIPTION_MOCK_DATA.map((m) => ({
    ...m,
    context: "subscription" as ContextType,
  })),
  ...API_KEYS_MOCK_DATA.map((m) => ({
    ...m,
    context: "api-keys" as ContextType,
  })),
  ...NOTIFICATIONS_MOCK_DATA.map((m) => ({
    ...m,
    context: "notifications" as ContextType,
  })),
  // IAM sub-feature contexts
  ...IAM_USERS_MOCK_DATA.map((m) => ({
    ...m,
    context: "iam-users" as ContextType,
  })),
  ...IAM_ROLES_MOCK_DATA.map((m) => ({
    ...m,
    context: "iam-roles" as ContextType,
  })),
  ...IAM_PERMISSIONS_MOCK_DATA.map((m) => ({
    ...m,
    context: "iam-permissions" as ContextType,
  })),
  ...IAM_MATRIX_MOCK_DATA.map((m) => ({
    ...m,
    context: "iam-matrix" as ContextType,
  })),
  ...IAM_ASSIGNMENTS_MOCK_DATA.map((m) => ({
    ...m,
    context: "iam-assignments" as ContextType,
  })),
  // Tenancy sub-feature contexts
  ...TENANCY_REGIONS_MOCK_DATA.map((m) => ({
    ...m,
    context: "tenancy-regions" as ContextType,
  })),
  ...TENANCY_ORGANIZATIONS_MOCK_DATA.map((m) => ({
    ...m,
    context: "tenancy-organizations" as ContextType,
  })),
  ...TENANCY_WORKSPACES_MOCK_DATA.map((m) => ({
    ...m,
    context: "tenancy-workspaces" as ContextType,
  })),
  ...TENANCY_TENANTS_MOCK_DATA.map((m) => ({
    ...m,
    context: "tenancy-tenants" as ContextType,
  })),
  // System sub-feature contexts
  ...SYSTEM_SETUP_MOCK_DATA.map((m) => ({
    ...m,
    context: "system-setup" as ContextType,
  })),
  ...SYSTEM_CHANNELS_MOCK_DATA.map((m) => ({
    ...m,
    context: "system-channels" as ContextType,
  })),
  ...AI_ASSISTANT_MOCK_DATA.map((m) => ({
    ...m,
    context: "ai-assistant" as ContextType,
  })),
  // Account sub-feature contexts
  ...ACCOUNT_PROFILE_MOCK_DATA.map((m) => ({
    ...m,
    context: "account-profile" as ContextType,
  })),
  ...ACCOUNT_SECURITY_MOCK_DATA.map((m) => ({
    ...m,
    context: "account-security" as ContextType,
  })),
  ...ACCOUNT_SESSIONS_MOCK_DATA.map((m) => ({
    ...m,
    context: "account-sessions" as ContextType,
  })),
  ...ACCOUNT_NOTIFICATIONS_MOCK_DATA.map((m) => ({
    ...m,
    context: "account-notifications" as ContextType,
  })),
  ...ACCOUNT_PREFERENCES_MOCK_DATA.map((m) => ({
    ...m,
    context: "account-preferences" as ContextType,
  })),
  // Cache Monitoring
  ...CACHE_REDIS_MOCK_DATA.map((m) => ({ ...m, context: "cache-monitoring-redis" as ContextType })),
  ...CACHE_MEMCACHE_MOCK_DATA.map((m) => ({ ...m, context: "cache-monitoring-memcache" as ContextType })),
  ...CACHE_VALKEY_MOCK_DATA.map((m) => ({ ...m, context: "cache-monitoring-valkey" as ContextType })),
  // Queueing Monitoring
  ...QUEUEING_KAFKA_MOCK_DATA.map((m) => ({ ...m, context: "queueing-monitoring-kafka" as ContextType })),
  ...CONFLUENT_KAFKA_MOCK_DATA.map((m) => ({ ...m, context: "queueing-monitoring-confluent-kafka" as ContextType })),
  ...RABBITMQ_MOCK_DATA.map((m) => ({ ...m, context: "queueing-monitoring-rabbitmq" as ContextType })),
  // Pub/Sub Monitoring
  ...PUBSUB_REDIS_MOCK_DATA.map((m) => ({ ...m, context: "pubsub-monitoring-redis" as ContextType })),
  ...PUBSUB_MQTT_MOCK_DATA.map((m) => ({ ...m, context: "pubsub-monitoring-mqtt" as ContextType })),
  ...PUBSUB_GOOGLE_MOCK_DATA.map((m) => ({ ...m, context: "pubsub-monitoring-google" as ContextType })),
  // NATS Monitoring
  ...NATS_CORE_MOCK_DATA.map((m) => ({ ...m, context: "messaging-monitoring-nats-core" as ContextType })),
  ...NATS_JETSTREAM_MOCK_DATA.map((m) => ({ ...m, context: "messaging-monitoring-nats-jetstream" as ContextType })),
];

// ============================================================================
// Comprehensive Response Enrichment
// Transforms brief mock answers into structured Insight → Root Cause →
// Recommendation → Summary format for ALL mock LLM responses.
// ============================================================================

function enrichMockResponse(
  question: string,
  briefAnswer: string,
  contextType: ContextType,
): string {
  const now = new Date();
  const ts = now.toISOString().replace("T", " ").substring(0, 19) + " UTC";

  // Context-specific icons and labels
  const contextMeta: Record<string, { icon: string; label: string; domain: string }> = {
    metrics: { icon: "📊", label: "Metrics Analysis", domain: "Telemetry" },
    logs: { icon: "📋", label: "Log Analysis", domain: "Telemetry" },
    traces: { icon: "🔗", label: "Trace Analysis", domain: "Telemetry" },
    alerts: { icon: "🚨", label: "Alert Analysis", domain: "Monitoring" },
    "alert-rules": { icon: "📡", label: "Alert Rule Analysis", domain: "Monitoring" },
    "infra-overview": { icon: "🖥️", label: "Infrastructure Analysis", domain: "Infrastructure" },
    "infra-cpu": { icon: "💻", label: "CPU Analysis", domain: "Infrastructure" },
    "infra-memory": { icon: "🧠", label: "Memory Analysis", domain: "Infrastructure" },
    "infra-storage": { icon: "💾", label: "Storage Analysis", domain: "Infrastructure" },
    "infra-network": { icon: "🌐", label: "Network Analysis", domain: "Infrastructure" },
    "kubernetes-overview": { icon: "☸️", label: "Kubernetes Overview", domain: "Kubernetes" },
    "kubernetes-clusters": { icon: "☸️", label: "Cluster Analysis", domain: "Kubernetes" },
    "kubernetes-namespaces": { icon: "☸️", label: "Namespace Analysis", domain: "Kubernetes" },
    "kubernetes-nodes": { icon: "☸️", label: "Node Analysis", domain: "Kubernetes" },
    "kubernetes-pods": { icon: "☸️", label: "Pod Analysis", domain: "Kubernetes" },
    "kubernetes-deployments": { icon: "☸️", label: "Deployment Analysis", domain: "Kubernetes" },
    "kubernetes-pv": { icon: "☸️", label: "PersistentVolume Analysis", domain: "Kubernetes" },
    "kubernetes-api-server": { icon: "☸️", label: "API Server Analysis", domain: "Kubernetes" },
    "kubernetes-coredns": { icon: "☸️", label: "CoreDNS Analysis", domain: "Kubernetes" },
    agents: { icon: "🤖", label: "Agent Analysis", domain: "Monitoring" },
    uptime: { icon: "⏱️", label: "Uptime Analysis", domain: "Monitoring" },
    "status-page": { icon: "📢", label: "Status Page Analysis", domain: "Monitoring" },
    correlations: { icon: "🔀", label: "Correlation Analysis", domain: "Telemetry" },
    dashboard: { icon: "📈", label: "Dashboard Analysis", domain: "Platform" },
    exemplars: { icon: "🔍", label: "Exemplar Analysis", domain: "Telemetry" },
    "service-map": { icon: "🗺️", label: "Service Map Analysis", domain: "Monitoring" },
    "network-map": { icon: "🕸️", label: "Network Map Analysis", domain: "Monitoring" },
    reports: { icon: "📄", label: "Report Analysis", domain: "Platform" },
    iam: { icon: "🔐", label: "IAM Analysis", domain: "Security" },
    tenancy: { icon: "🏢", label: "Tenancy Analysis", domain: "Platform" },
    "data-masking": { icon: "🎭", label: "Data Masking Analysis", domain: "Security" },
    audit: { icon: "📜", label: "Audit Analysis", domain: "Security" },
    retention: { icon: "🗂️", label: "Retention Analysis", domain: "Platform" },
    subscription: { icon: "💳", label: "Subscription Analysis", domain: "Platform" },
    "api-keys": { icon: "🔑", label: "API Key Analysis", domain: "Security" },
    notifications: { icon: "🔔", label: "Notification Analysis", domain: "Platform" },
    "anomaly-detection": { icon: "⚡", label: "Anomaly Analysis", domain: "AI Intelligence" },
    "corrective-maintenance": { icon: "🔧", label: "Remediation Analysis", domain: "AI Intelligence" },
    "predictive-maintenance": { icon: "🔮", label: "Predictive Analysis", domain: "AI Intelligence" },
    "db-monitoring-inventory": { icon: "🗄️", label: "Database Fleet Analysis", domain: "DB Monitoring" },
    "cost-optimization": { icon: "💰", label: "Cost Analysis", domain: "AI Intelligence" },
  };

  const meta = contextMeta[contextType] || { icon: "📊", label: "Analysis", domain: "Platform" };

  // Extract key data points from the brief answer for structured sections
  const hasNumbers = /\d+/.test(briefAnswer);
  const hasPercentage = /\d+(\.\d+)?%/.test(briefAnswer);
  const hasSeverity = /critical|severe|high|warning|error|fail|down|offline/i.test(briefAnswer);
  const hasAction = /recommend|should|suggest|action|fix|resolve|check|monitor|enable|disable|increase|decrease|update|upgrade/i.test(briefAnswer);

  const lines: string[] = [];

  // ─── 1. INSIGHT HEADER ───
  lines.push(`# ${meta.icon} ${meta.label} — ${ts}`);
  lines.push(`**Domain:** ${meta.domain} | **Query:** "${question.substring(0, 120)}${question.length > 120 ? "..." : ""}"`);
  lines.push("");

  // ─── 2. INSIGHT (key findings from brief answer) ───
  lines.push(`## 🔍 Insight`);
  lines.push("");
  lines.push(briefAnswer);
  lines.push("");

  // ─── 3. ROOT CAUSE ANALYSIS ───
  lines.push(`## 🧠 Root Cause Analysis`);
  lines.push("");

  if (hasSeverity) {
    lines.push(`Based on the observed indicators, the likely contributing factors are:`);
    lines.push("");
    lines.push(`1. **Primary Factor** — The conditions described above suggest an underlying resource constraint, configuration drift, or workload anomaly that has crossed a detection threshold.`);
    if (hasNumbers) {
      lines.push(`2. **Quantitative Evidence** — The numerical indicators (utilization rates, error counts, latency values) confirm this is not a transient event but a sustained pattern requiring intervention.`);
    }
    if (hasPercentage) {
      lines.push(`3. **Impact Assessment** — The percentage-based metrics indicate measurable degradation that, if left unaddressed, will likely worsen over time.`);
    }
    lines.push(`4. **Correlation** — Cross-signal analysis suggests this event may be linked to recent deployment activity, infrastructure changes, or upstream dependency issues.`);
  } else {
    lines.push(`1. **Current State** — The system is operating within expected parameters based on the available data.`);
    lines.push(`2. **Trend Analysis** — Historical patterns suggest this behavior is consistent with normal operational cycles.`);
    if (hasNumbers) {
      lines.push(`3. **Key Metrics** — The observed values fall within acceptable thresholds, though continuous monitoring is recommended.`);
    }
    lines.push(`4. **Risk Level** — Low immediate risk, but proactive optimization can improve efficiency and prevent future issues.`);
  }
  lines.push("");

  // ─── 4. RECOMMENDED ACTIONS ───
  lines.push(`## ✅ Recommended Actions`);
  lines.push("");
  lines.push(`**Immediate (P0)**`);
  lines.push(`1. Verify the current system state by reviewing the relevant dashboard panels and confirming the data accuracy.`);
  lines.push(`2. Check for any recent deployment or configuration changes that may correlate with the observed conditions.`);
  lines.push("");
  lines.push(`**Short-Term (P1)**`);
  if (hasAction) {
    lines.push(`3. Follow the specific recommendations mentioned in the insight above.`);
  } else {
    lines.push(`3. Set up targeted alerting thresholds to catch similar conditions earlier in the future.`);
  }
  lines.push(`4. Review resource allocation (CPU, memory, storage) and adjust if utilization patterns indicate over/under-provisioning.`);
  lines.push(`5. Consult the TelemetryFlow documentation for best practices on optimizing this specific workload type.`);
  lines.push("");
  lines.push(`**Long-Term (P2)**`);
  lines.push(`6. Implement automated remediation policies using the Corrective Maintenance module.`);
  lines.push(`7. Schedule a capacity planning review based on 30-day trend data.`);
  lines.push(`8. Consider enabling the Predictive Maintenance module for proactive failure prediction.`);
  lines.push("");

  // ─── 5. SUMMARY ───
  lines.push(`## 📋 Summary`);
  lines.push("");
  if (hasSeverity) {
    lines.push(`**Status:** 🟠 **Attention Required** — The analysis indicates conditions that warrant investigation. While not immediately critical, the observed patterns suggest a degrading trend that should be addressed within the recommended timeframes above.`);
  } else {
    lines.push(`**Status:** 🟢 **Healthy** — The analysis indicates normal operating conditions. Continue routine monitoring and follow the long-term recommendations to maintain optimal performance.`);
  }
  lines.push("");
  lines.push(`---`);
  lines.push(`*Generated by TelemetryFlow AI Assistant | Context: ${meta.label} | ${ts}*`);

  return lines.join("\n");
}

function generateMockMessages(contextType?: ContextType): ChatMessage[] {
  const context = contextType || "logs";
  const mockData = MOCK_AI_RESPONSES[context]?.[0] ?? FALLBACK_QA;

  return [
    {
      id: "msg-1",
      role: "user",
      content: mockData.question,
      createdAt: new Date(Date.now() - 10 * 60 * 1000).toISOString(),
    },
    {
      id: "msg-2",
      role: "assistant",
      content: enrichMockResponse(mockData.question, mockData.answer, context),
      tokensUsed: Math.floor(Math.random() * 800) + 400,
      modelId: "claude-sonnet-4-20250514",
      latencyMs: Math.floor(Math.random() * 2000) + 1500,
      createdAt: new Date(Date.now() - 9 * 60 * 1000).toISOString(),
    },
  ];
}

// Get context-aware streaming response with cross-context question matching
// This function searches across ALL mock files to find the best matching answer
function getContextAwareResponse(
  contextType: ContextType,
  userMessage?: string,
): string {
  const contextResponses = MOCK_AI_RESPONSES[contextType];

  // If no user message, return first response from current context
  if (!userMessage) {
    if (contextResponses && contextResponses.length > 0) {
      return enrichMockResponse(contextResponses[0].question, contextResponses[0].answer, contextType);
    }
    return enrichMockResponse(
      FALLBACK_QA.question,
      FALLBACK_QA.answer,
      "dashboard",
    );
  }

  // Normalize user message for matching
  const normalizedMessage = userMessage.toLowerCase().trim();

  // Search across ALL mock responses for best match (cross-context search)
  let bestMatch = contextResponses?.[0] ?? FALLBACK_QA;
  let bestMatchContext: ContextType = contextType;
  let bestScore = 0;

  for (const response of ALL_MOCK_RESPONSES) {
    const normalizedQuestion = response.question.toLowerCase().trim();

    // Exact match - return immediately
    if (normalizedQuestion === normalizedMessage) {
      return enrichMockResponse(
        response.question,
        response.answer,
        (response as any).context || contextType,
      );
    }

    // Calculate similarity score based on word overlap
    const messageWords = normalizedMessage.split(/\s+/);
    const questionWords = normalizedQuestion.split(/\s+/);

    let matchCount = 0;
    for (const word of messageWords) {
      if (
        word.length > 2 &&
        questionWords.some((qw) => qw.includes(word) || word.includes(qw))
      ) {
        matchCount++;
      }
    }

    const score = matchCount / Math.max(messageWords.length, 1);
    if (score > bestScore) {
      bestScore = score;
      bestMatch = response;
      bestMatchContext = (response as any).context || contextType;
    }
  }

  // Return best match if score is reasonable (>30% word match)
  if (bestScore > 0.3) {
    return enrichMockResponse(bestMatch.question, bestMatch.answer, bestMatchContext);
  }

  // Fallback to first response in current context
  if (contextResponses && contextResponses.length > 0) {
    return enrichMockResponse(contextResponses[0].question, contextResponses[0].answer, contextType);
  }

  return enrichMockResponse(
    FALLBACK_QA.question,
    FALLBACK_QA.answer,
    "dashboard",
  );
}

// ==================== API CLIENT ====================

export const llmApi = {
  // ==================== PROVIDERS ====================

  /**
   * Create a new LLM provider
   */
  async createProvider(data: CreateLLMProviderRequest): Promise<LLMProvider> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      const mockProviders = generateMockProviders();
      return {
        ...mockProviders[0],
        id: `provider-${Date.now()}`,
        name: data.name,
        providerType: data.providerType,
        modelId: data.modelId,
        baseUrl: data.baseUrl,
        apiKeyHint: `${data.apiKey.substring(0, 5)}...${data.apiKey.slice(-4)}`,
        modelConfig: {
          temperature: data.temperature ?? 0.7,
          maxTokens: data.maxTokens ?? 4096,
          topP: data.topP ?? 1,
          samplingMode: data.samplingMode ?? "auto",
        },
        isDefault: data.isDefault ?? false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
    }

    const response = await collectorClient.post<LLMProvider>(
      LLM_ENDPOINTS.PROVIDERS,
      data,
    );
    return (response as any).data ?? (response as any);
  },

  /**
   * List LLM providers
   */
  async listProviders(
    query: ListLLMProvidersQuery = {},
  ): Promise<PaginatedProviders> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      // Use shared mock cache from llm-config so enable/disable changes
      // made on the AI Assistant settings page are reflected here too.
      let providers: LLMProvider[] = getMockProviders().map((p) => ({
        id: p.id,
        organizationId: "org-devopscorner",
        name: p.displayName || p.name,
        providerType: p.provider as LLMProvider["providerType"],
        apiKeyHint: p.apiKey ? `${p.apiKey.substring(0, 5)}...` : "***",
        modelId: p.modelId,
        baseUrl: p.apiEndpoint || "",
        modelConfig: {
          temperature: p.temperature ?? 0.7,
          maxTokens: p.maxTokens ?? 4096,
          topP: p.topP ?? 1,
          samplingMode: (p as any).samplingMode ?? "auto",
        },
        isDefault: p.isDefault,
        isActive: p.enabled,
        usageCount: 0,
        lastUsedAt: undefined,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      }));

      if (query.isActive !== undefined) {
        providers = providers.filter((p) => p.isActive === query.isActive);
      }
      if (query.providerType) {
        providers = providers.filter(
          (p) => p.providerType === query.providerType,
        );
      }

      return {
        items: providers,
        total: providers.length,
        page: query.page || 1,
        pageSize: query.pageSize || 20,
      };
    }

    const response = await collectorClient.get<PaginatedProviders>(
      LLM_ENDPOINTS.PROVIDERS,
      { params: query },
    );
    // Handle both wrapped { data: T } and unwrapped T responses
    return response.data ?? (response as unknown as PaginatedProviders);
  },

  /**
   * Get default provider
   */
  async getDefaultProvider(): Promise<LLMProvider | null> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      const p = getMockProviders().find((p) => p.isDefault);
      if (!p) return null;
      return {
        id: p.id,
        organizationId: "org-devopscorner",
        name: p.displayName || p.name,
        providerType: p.provider as LLMProvider["providerType"],
        apiKeyHint: p.apiKey ? `${p.apiKey.substring(0, 5)}...` : "***",
        modelId: p.modelId,
        baseUrl: p.apiEndpoint || "",
        modelConfig: {
          temperature: p.temperature ?? 0.7,
          maxTokens: p.maxTokens ?? 4096,
          topP: p.topP ?? 1,
          samplingMode: (p as any).samplingMode ?? "auto",
        },
        isDefault: p.isDefault,
        isActive: p.enabled,
        usageCount: 0,
        lastUsedAt: undefined,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      };
    }

    try {
      const response = await collectorClient.get<LLMProvider>(
        LLM_ENDPOINTS.PROVIDER_DEFAULT,
      );
      return (response as any).data ?? (response as any);
    } catch (error: unknown) {
      if (error && typeof error === "object" && "response" in error) {
        const axiosError = error as { response?: { status?: number } };
        if (axiosError.response?.status === 404) {
          return null;
        }
      }
      throw error;
    }
  },

  /**
   * Get provider by ID
   */
  async getProvider(id: string): Promise<LLMProvider> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      const providers = generateMockProviders();
      return providers.find((p) => p.id === id) || providers[0];
    }

    const response = await collectorClient.get<LLMProvider>(
      LLM_ENDPOINTS.PROVIDER(id),
    );
    return (response as any).data ?? (response as any);
  },

  /**
   * Update provider
   */
  async updateProvider(
    id: string,
    data: UpdateLLMProviderRequest,
  ): Promise<LLMProvider> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      const providers = generateMockProviders();
      const provider = providers[0];
      return {
        ...provider,
        ...data,
        apiKeyHint: data.apiKey
          ? `${data.apiKey.substring(0, 5)}...${data.apiKey.slice(-4)}`
          : provider.apiKeyHint,
        modelConfig: {
          temperature: data.temperature ?? provider.modelConfig.temperature,
          maxTokens: data.maxTokens ?? provider.modelConfig.maxTokens,
          topP: data.topP ?? provider.modelConfig.topP,
          samplingMode: data.samplingMode ?? provider.modelConfig.samplingMode ?? "auto",
        },
        updatedAt: new Date().toISOString(),
      };
    }

    const response = await collectorClient.patch<LLMProvider>(
      LLM_ENDPOINTS.PROVIDER(id),
      data,
    );
    return (response as any).data ?? (response as any);
  },

  /**
   * Set provider as default
   */
  async setDefaultProvider(id: string): Promise<LLMProvider> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      const providers = getMockProviders();
      providers.forEach((p) => {
        p.isDefault = p.id === id;
      });
      const p = providers.find((p) => p.id === id) || providers[0];
      return {
        id: p.id,
        organizationId: "org-devopscorner",
        name: p.displayName || p.name,
        providerType: p.provider as LLMProvider["providerType"],
        apiKeyHint: p.apiKey ? `${p.apiKey.substring(0, 5)}...` : "***",
        modelId: p.modelId,
        baseUrl: p.apiEndpoint || "",
        modelConfig: {
          temperature: p.temperature ?? 0.7,
          maxTokens: p.maxTokens ?? 4096,
          topP: p.topP ?? 1,
          samplingMode: (p as any).samplingMode ?? "auto",
        },
        isDefault: p.isDefault,
        isActive: p.enabled,
        usageCount: 0,
        lastUsedAt: undefined,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      };
    }

    const response = await collectorClient.post<LLMProvider>(
      LLM_ENDPOINTS.PROVIDER_SET_DEFAULT(id),
    );
    return (response as any).data ?? (response as any);
  },

  /**
   * Validate provider API key
   */
  async validateProvider(id: string): Promise<ValidateApiKeyResponse> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      return { valid: true, message: "API key is valid" };
    }

    const response = await collectorClient.post<ValidateApiKeyResponse>(
      LLM_ENDPOINTS.PROVIDER_VALIDATE(id),
    );
    return (response as any).data ?? (response as any);
  },

  /**
   * Delete provider
   */
  async deleteProvider(id: string): Promise<void> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      return;
    }

    await collectorClient.delete(LLM_ENDPOINTS.PROVIDER(id));
  },

  // ==================== CHAT ====================

  /**
   * Send a chat message
   */
  async sendMessage(data: SendMessageRequest): Promise<SendMessageResponse> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      const messages = generateMockMessages();
      return {
        conversationId: data.conversationId || `conv-${Date.now()}`,
        message: messages[1],
        usage: {
          promptTokens: 150,
          completionTokens: 300,
          totalTokens: 450,
        },
      };
    }

    const response = await collectorClient.post<SendMessageResponse>(
      LLM_ENDPOINTS.CHAT_MESSAGE,
      data,
    );
    return (response as any).data ?? (response as any);
  },

  /**
   * Send a chat message with streaming response
   * Returns an EventSource for SSE handling
   */
  createMessageStream(
    data: SendMessageRequest,
    onEvent: (event: StreamEvent) => void,
    onError?: (error: Error) => void,
  ): () => void {
    if (config.useMock) {
      // Mock streaming with context-aware response matched to user question
      const contextType = data.contextType || "dashboard";
      const mockResponse = getContextAwareResponse(contextType, data.message);
      const words = mockResponse.split(" ");
      let index = 0;
      let aborted = false;

      // Send start event
      setTimeout(() => {
        if (!aborted) {
          onEvent({ type: "start", conversationId: `conv-${Date.now()}` });
        }
      }, 100);

      // Stream words
      const interval = setInterval(() => {
        if (aborted || index >= words.length) {
          clearInterval(interval);
          if (!aborted) {
            onEvent({
              type: "end",
              messageId: `msg-${Date.now()}`,
              latencyMs: Math.floor(Math.random() * 2000) + 1500,
            });
          }
          return;
        }
        onEvent({ type: "chunk", content: words[index] + " " });
        index++;
      }, 35);

      return () => {
        aborted = true;
        clearInterval(interval);
      };
    }

    // Real SSE implementation
    const controller = new AbortController();
    const token = iamClient.getAccessToken();

    fetch(`${config.apiUrl}${LLM_ENDPOINTS.CHAT_STREAM}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(data),
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) {
          // Try to extract the error message from the response body
          try {
            const body = await response.json();
            const msgs = body?.message;
            const detail = Array.isArray(msgs)
              ? msgs.join(", ")
              : (msgs ?? body?.error ?? `HTTP ${response.status}`);
            throw new Error(detail);
          } catch (parseErr) {
            if (
              parseErr instanceof Error &&
              parseErr.message !== `HTTP ${response.status}`
            )
              throw parseErr;
            throw new Error(`HTTP ${response.status}`);
          }
        }

        const reader = response.body?.getReader();
        if (!reader) throw new Error("No reader available");

        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            if (line.startsWith("data: ")) {
              try {
                const event = JSON.parse(line.slice(6)) as StreamEvent;
                onEvent(event);
              } catch {
                // Ignore parse errors
              }
            }
          }
        }
      })
      .catch((error) => {
        if (error.name !== "AbortError") {
          onError?.(error);
        }
      });

    return () => controller.abort();
  },

  /**
   * List conversations
   */
  async listConversations(
    query: ListConversationsQuery = {},
  ): Promise<PaginatedConversations> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      let conversations = generateMockConversations();

      if (query.contextType) {
        conversations = conversations.filter(
          (c) => c.contextType === query.contextType,
        );
      }
      if (query.isArchived !== undefined) {
        conversations = conversations.filter(
          (c) => c.isArchived === query.isArchived,
        );
      }
      if (query.search) {
        const search = query.search.toLowerCase();
        conversations = conversations.filter((c) =>
          c.title?.toLowerCase().includes(search),
        );
      }

      return {
        items: conversations,
        total: conversations.length,
        page: query.page || 1,
        pageSize: query.pageSize || 20,
      };
    }

    const response = await collectorClient.get<PaginatedConversations>(
      LLM_ENDPOINTS.CONVERSATIONS,
      { params: query },
    );
    // Handle both wrapped { data: T } and unwrapped T responses
    return response.data ?? (response as unknown as PaginatedConversations);
  },

  /**
   * Get conversation with messages
   */
  async getConversation(id: string): Promise<ConversationDetail> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      const conversations = generateMockConversations();
      const conversation = conversations[0];
      return {
        ...conversation,
        id,
        messages: generateMockMessages(),
      };
    }

    const response = await collectorClient.get<ConversationDetail>(
      LLM_ENDPOINTS.CONVERSATION(id),
    );
    return (response as any).data ?? (response as any);
  },

  /**
   * Archive conversation
   */
  async archiveConversation(id: string): Promise<void> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      return;
    }

    await collectorClient.post(LLM_ENDPOINTS.CONVERSATION_ARCHIVE(id));
  },

  /**
   * Delete conversation
   */
  async deleteConversation(id: string): Promise<void> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      return;
    }

    await collectorClient.delete(LLM_ENDPOINTS.CONVERSATION(id));
  },

  // ==================== INSIGHTS ====================

  /**
   * Generate an AI insight
   */
  async generateInsight(data: GenerateInsightRequest): Promise<Insight> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 2000));

      const insightContent: Record<InsightType, string> = {
        chronology: enrichMockResponse(
          "Generate incident chronology for the last 24 hours",
          `## Incident Timeline\n\n- **10:45 UTC** — First error spike detected in auth-service (error rate jumped from 0.2% to 4.8%)\n- **10:47 UTC** — Database connection timeouts begin (P99 latency: 50ms → 3000ms)\n- **10:52 UTC** — Alert triggered: "Auth Error Rate > 5%"\n- **10:55 UTC** — Auto-scaling triggered for auth-service (2 → 4 replicas)\n- **11:02 UTC** — Error rate begins to normalize after connection pool expansion\n\n**Primary finding:** Database connection pool exhaustion (10/10 connections saturated) was the cascading failure point triggered by a 3x traffic surge from the marketing campaign launch at 10:43 UTC.`,
          data.contextType || "dashboard",
        ),
        prediction: enrichMockResponse(
          "Predict potential issues for the next 24 hours",
          `## Predictive Analysis — Next 24 Hours\n\n1. **High Risk (74%):** Database CPU projected to exceed 80% during peak hours (4-6 PM UTC) based on Holt-Winters seasonal model (R²=0.91)\n2. **Medium Risk (52%):** Auth service latency spikes likely during the same window due to correlated CPU pressure\n3. **Low Risk (23%):** Log ingestion volume may exceed current retention buffer capacity\n\n**Confidence:** High for item 1 (seasonal pattern well-established over 14 days), medium for items 2-3.`,
          data.contextType || "dashboard",
        ),
        recommendation: enrichMockResponse(
          "Generate optimization recommendations",
          `## Optimization Opportunities\n\n**Immediate Impact ($1,240/mo savings):**\n1. Rightsize 12 EC2 instances averaging 35% CPU utilization\n2. Purchase Reserved Instances for RDS Multi-AZ (3-year term)\n3. Delete 47 unattached EBS volumes\n\n**Performance Improvements:**\n4. Add database read replica to reduce primary load by ~40%\n5. Implement Redis caching layer for top 10 queried endpoints\n6. Enable HTTP/2 connection multiplexing on API gateway\n\n**Reliability:**\n7. Configure PodDisruptionBudgets for all critical services\n8. Set up cross-region backup replication`,
          data.contextType || "dashboard",
        ),
        "root-cause": enrichMockResponse(
          "Perform root cause analysis on recent anomalies",
          `## Root Cause: Database Connection Pool Exhaustion\n\n**Primary Cause:** Connection pool maxed at 10 concurrent connections while peak demand reached 47 concurrent requests (470% over-provisioned).\n\n**Contributing Factors:**\n1. Missing connection timeout configuration — stale connections held indefinitely\n2. No connection pooling middleware (e.g., PgBouncer) — each client opens a direct connection\n3. Synchronous database calls blocking event loop threads in auth-service\n4. Marketing campaign launch at 10:43 UTC caused 3x traffic surge (not pre-scaled)\n\n**Evidence Chain:**\n- Connection count peaked at 10/10 at 10:47 UTC\n- Query P99 latency increased from 50ms to 3000ms\n- Thread pool exhausted at 10:52 UTC triggering cascade failure\n- Error rate normalized at 11:02 UTC after auto-scaling added replicas`,
          data.contextType || "dashboard",
        ),
        pattern: enrichMockResponse(
          "Detect patterns in telemetry data",
          `## Detected Patterns\n\n1. **Weekly Pattern:** Error rates spike every Monday 9-10 AM UTC — likely batch job contention with user traffic\n2. **Daily Pattern:** API latency increases 15% during 12-1 PM UTC (lunch hours) — correlates with elevated request volume\n3. **Anomaly:** Unexpected 3x traffic spike on March 15th — traced to a viral social media campaign\n4. **Seasonal Trend:** Storage growth accelerating at 8%/week — will hit 80% capacity in ~35 days\n\n**Statistical Correlations:**\n- High correlation (0.85) between API latency and database CPU utilization\n- Error rate strongly correlates (0.78) with deployment events\n- Memory usage shows weekly cyclic pattern with 0.92 autocorrelation`,
          data.contextType || "dashboard",
        ),
      };

      return {
        insightType: data.insightType,
        contextType: data.contextType,
        timeRange: {
          from:
            data.timeFrom ||
            new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
          to: data.timeTo || new Date().toISOString(),
        },
        content: insightContent[data.insightType],
        modelId: "claude-sonnet-4-20250514",
        usage: {
          promptTokens: 500,
          completionTokens: 800,
          totalTokens: 1300,
        },
        latencyMs: 1850,
        generatedAt: new Date().toISOString(),
      };
    }

    const response = await collectorClient.post<Insight>(
      LLM_ENDPOINTS.INSIGHTS_GENERATE,
      data,
    );
    return (response as any).data ?? (response as any);
  },

  /**
   * Shortcut methods for specific insight types
   */
  async generateChronology(
    data: Omit<GenerateInsightRequest, "insightType">,
  ): Promise<Insight> {
    return this.generateInsight({ ...data, insightType: "chronology" });
  },

  async generateRootCause(
    data: Omit<GenerateInsightRequest, "insightType">,
  ): Promise<Insight> {
    return this.generateInsight({ ...data, insightType: "root-cause" });
  },

  async generatePrediction(
    data: Omit<GenerateInsightRequest, "insightType">,
  ): Promise<Insight> {
    return this.generateInsight({ ...data, insightType: "prediction" });
  },

  async generateRecommendations(
    data: Omit<GenerateInsightRequest, "insightType">,
  ): Promise<Insight> {
    return this.generateInsight({ ...data, insightType: "recommendation" });
  },

  async detectPatterns(
    data: Omit<GenerateInsightRequest, "insightType">,
  ): Promise<Insight> {
    return this.generateInsight({ ...data, insightType: "pattern" });
  },
};

export default llmApi;
