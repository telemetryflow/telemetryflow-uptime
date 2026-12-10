/**
 * Default platform API keys — shared definitions.
 *
 * Single source of truth for the system/service API keys, used by BOTH the seed
 * (`DefaultApiKeysSeed`) and the deploy-safe rehash migration
 * (`RehashDefaultApiKeySecrets1708000000004`) so they can never drift.
 *
 * SECURITY / HASHING: the stored `api_key_secret` MUST be computed with
 * `ApiKey.hashSecret()` (keyed HMAC-SHA256), the same scheme the ingestion guard
 * uses for lookup. A bare `sha256(secret)` — the previous seed behavior — never
 * matches the guard, so every seeded key failed with `key_not_found`.
 */

import * as crypto from "crypto";

export interface SeedApiKey {
  name: string;
  description: string;
  organization_code: string;
  key_type: "service" | "standard";
  is_system: boolean;
  api_key_id: string;
  api_key_secret_raw: string;
  encrypt_key_raw: string;
  permissions: string[];
  scopes: string[];
  environment: string;
}

/**
 * Encrypt a per-key encryption key using the platform ENCRYPTION_KEY
 * (AES-256-GCM). Output: base64(iv[16] || authTag[16] || ciphertext).
 */
export function encryptWithPlatformKey(
  plaintext: string,
  platformKey: string,
): string {
  const key = crypto.createHash("sha256").update(platformKey).digest();
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  let encrypted = cipher.update(plaintext, "utf8", "hex");
  encrypted += cipher.final("hex");
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, Buffer.from(encrypted, "hex")]).toString(
    "base64",
  );
}

const SHARED_SERVICE_PERMISSIONS = [
  // Telemetry — full access (hierarchical: covers all telemetry:*:read/write/manage)
  "telemetry:read",
  "telemetry:write",
  "telemetry:manage",
  // Monitoring — full access (covers monitoring:agent:*, monitoring:vm:*, etc.)
  "monitoring:read",
  "monitoring:write",
  // Alerting
  "alerting:read",
  "alerting:write",
  // Dashboard
  "dashboard:read",
  "dashboard:write",
  // API Keys (for validation / self-management)
  "api-keys:read",
  "api-keys:write",
  "api-keys:validate",
  // Tenancy — read access for context
  "organizations:read",
  "organization:read",
  "workspaces:read",
  "workspace:read",
  "regions:read",
  "region:read",
  "tenants:read",
  "tenant:read",
  // Platform management
  "platform:manage",
  "platform:audit",
  "audit:read",
];

const AGENT_WRITE_PERMISSIONS = [
  "monitoring:agent:read",
  "monitoring:agent:write",
  "telemetry:metrics:write",
  "telemetry:traces:write",
  "telemetry:logs:write",
];

/**
 * Build the default API-key definitions. The TelemetriData system key resolves
 * its id/secret from env (`TELEMETRYFLOW_API_KEY_ID` / `_SECRET`) so the agent +
 * platform can share deployment secrets, falling back to fixed dev values.
 */
export function getDefaultApiKeys(): SeedApiKey[] {
  return [
    // ── 1. TelemetriData: System/Platform Key (from .env) ──
    {
      name: "TFO Platform Key — TelemetriData",
      description:
        "System API key for TFO-Agent and TFO-Collector machine-to-machine auth. Cannot be deleted.",
      organization_code: "TELEMETRIDATA",
      key_type: "service",
      is_system: true,
      api_key_id:
        process.env.TELEMETRYFLOW_API_KEY_ID ||
        "tfk_cd370b538e591cb26f69de626aecb95e",
      api_key_secret_raw:
        process.env.TELEMETRYFLOW_API_KEY_SECRET ||
        "tfs_a96f08dc1cd4166b2846ae9f808b151955d74fb875d46491fd7daf9d1ff0afde",
      encrypt_key_raw: process.env.ENCRYPTION_KEY || "",
      permissions: SHARED_SERVICE_PERMISSIONS,
      scopes: ["agent", "collector", "otlp", "metrics", "traces", "logs", "alerts", "api"],
      environment: "system",
    },

    // ── 2. TelemetriData: Production Key ──
    {
      name: "TelemetriData Production API Key",
      description: "API key for TelemetriData production environment",
      organization_code: "TELEMETRIDATA",
      key_type: "service",
      is_system: false,
      api_key_id: "tfk_d6e8f0a2b4c6d8e0f2a4b6c8d0e2f4a6",
      api_key_secret_raw:
        "tfs_2a4b6c8d0e2f4a6b8c0d2e4f6a8b0c2d4e6f8a0b2c4d6e8f0a2b4c6d8e0f2a4",
      encrypt_key_raw:
        "1a3b5c7d9e0f2a4b6c8d0e2f4a6b8c0d2e4f6a8b0c2d4e6f8a0b2c4d6e8f0a2b",
      permissions: AGENT_WRITE_PERMISSIONS,
      scopes: ["agent", "collector", "otlp"],
      environment: "production",
    },

    // ── 3. TelemetriData: Staging Key ──
    {
      name: "TelemetriData Staging API Key",
      description: "API key for TelemetriData staging environment",
      organization_code: "TELEMETRIDATA",
      key_type: "service",
      is_system: false,
      api_key_id: "tfk_f1e2d3c4b5a6f7e8d9c0b1a2f3e4d5c6",
      api_key_secret_raw:
        "tfs_a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1",
      encrypt_key_raw:
        "7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8",
      permissions: AGENT_WRITE_PERMISSIONS,
      scopes: ["agent", "collector", "otlp"],
      environment: "staging",
    },

    // ── 4. TelemetryFlow: System/Platform Key ──
    {
      name: "TFO Platform Key — TelemetryFlow",
      description:
        "System API key for TFO-Agent and TFO-Collector machine-to-machine auth. Cannot be deleted.",
      organization_code: "TELEMETRYFLOW",
      key_type: "service",
      is_system: true,
      api_key_id: "tfk_e8f0a2b4c6d8e0f2a4b6c8d0e2f4a6b8",
      api_key_secret_raw:
        "tfs_4a6b8c0d2e4f6a8b0c2d4e6f8a0b2c4d6e8f0a2b4c6d8e0f2a4b6c8d0e2f4a6",
      encrypt_key_raw:
        "3b5c7d9e0f2a4b6c8d0e2f4a6b8c0d2e4f6a8b0c2d4e6f8a0b2c4d6e8f0a2b4c6",
      permissions: SHARED_SERVICE_PERMISSIONS,
      scopes: ["agent", "collector", "otlp", "metrics", "traces", "logs", "alerts", "api"],
      environment: "system",
    },

    // ── 5. TelemetryFlow: Production Key ──
    {
      name: "TelemetryFlow Production API Key",
      description: "API key for TelemetryFlow production environment",
      organization_code: "TELEMETRYFLOW",
      key_type: "service",
      is_system: false,
      api_key_id: "tfk_f0a2b4c6d8e0f2a4b6c8d0e2f4a6b8c0",
      api_key_secret_raw:
        "tfs_6a8b0c2d4e6f8a0b2c4d6e8f0a2b4c6d8e0f2a4b6c8d0e2f4a6b8c0d2e4f6a8",
      encrypt_key_raw:
        "5c7d9e0f2a4b6c8d0e2f4a6b8c0d2e4f6a8b0c2d4e6f8a0b2c4d6e8f0a2b4c6d8",
      permissions: AGENT_WRITE_PERMISSIONS,
      scopes: ["agent", "collector", "otlp"],
      environment: "production",
    },

    // ── 6. TelemetryFlow: Staging Key ──
    {
      name: "TelemetryFlow Staging API Key",
      description: "API key for TelemetryFlow staging environment",
      organization_code: "TELEMETRYFLOW",
      key_type: "service",
      is_system: false,
      api_key_id: "tfk_a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7",
      api_key_secret_raw:
        "tfs_b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3",
      encrypt_key_raw:
        "8b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9",
      permissions: AGENT_WRITE_PERMISSIONS,
      scopes: ["agent", "collector", "otlp"],
      environment: "staging",
    },
  ];
}
