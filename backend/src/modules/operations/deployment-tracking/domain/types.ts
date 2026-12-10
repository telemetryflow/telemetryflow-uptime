/**
 * Deployment Tracking — canonical domain types (guidelines §2).
 *
 * Framework-free. Every provider payload is translated to ONE
 * {@link CanonicalDeploymentEvent} before it touches state, so the command/
 * persistence layers never see provider-specific shapes. These are the single
 * source of truth for the provider + status vocabularies (the TypeORM entity and
 * ClickHouse rows reuse these unions).
 */

export const DEPLOYMENT_PROVIDERS = [
  "github",
  "gitlab",
  "bitbucket",
  "jenkins",
  "aws",
  "azure",
  "argocd",
  "cli",
] as const;
export type DeploymentProvider = (typeof DEPLOYMENT_PROVIDERS)[number];

export const DEPLOYMENT_STATUSES = [
  "queued",
  "running",
  "success",
  "failed",
  "rolled_back",
] as const;
export type DeploymentStatusValue = (typeof DEPLOYMENT_STATUSES)[number];

/** Narrowing guards for untrusted inbound values (validate at the boundary). */
export function isDeploymentProvider(v: unknown): v is DeploymentProvider {
  return (
    typeof v === "string" &&
    (DEPLOYMENT_PROVIDERS as readonly string[]).includes(v)
  );
}
export function isDeploymentStatus(v: unknown): v is DeploymentStatusValue {
  return (
    typeof v === "string" &&
    (DEPLOYMENT_STATUSES as readonly string[]).includes(v)
  );
}

/**
 * Canonical deployment event — the translated, tenant-attributed shape a
 * command consumes. `tenantId`/`workspaceId`/`projectId` are resolved
 * server-side from the auth context (never the body); `actorHash` is already
 * hashed (no raw PII); `url` is display-only (never fetched server-side).
 */
export interface CanonicalDeploymentEvent {
  tenantId: string;
  workspaceId: string;
  projectId: string;
  provider: DeploymentProvider;
  /** Provider run/deployment id — the dedup key with `provider`. */
  externalId: string;
  service: string;
  version: string;
  environment: string;
  status: DeploymentStatusValue;
  commitSha: string | null;
  commitRef: string | null;
  actorHash: string | null;
  url: string | null;
  startedAt: string | null; // ISO 8601
  finishedAt: string | null; // ISO 8601
  metadata: Record<string, unknown>;
}

/** A persisted deployment's current state (PG read-model, domain-pure). */
export interface DeploymentRecord {
  id: string;
  tenantId: string;
  workspaceId: string;
  projectId: string;
  provider: DeploymentProvider;
  externalId: string;
  service: string;
  version: string;
  environment: string;
  status: DeploymentStatusValue;
  commitSha: string | null;
  commitRef: string | null;
  actorHash: string | null;
  url: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}
