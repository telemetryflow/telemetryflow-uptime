import { DeploymentProvider, DeploymentStatusValue } from "../types";

export const DEPLOYMENT_EVENT_WRITE_REPOSITORY =
  "DEPLOYMENT_EVENT_WRITE_REPOSITORY";

/**
 * One append-only row for the ClickHouse `deployment_events` timeline — a single
 * status transition. Timestamps are ISO 8601 strings (the CH layer wraps them
 * with `parseDateTime64BestEffort`). `metadata` is a JSON string.
 */
export interface DeploymentEventRow {
  tenantId: string;
  workspaceId: string;
  projectId: string;
  deploymentId: string;
  provider: DeploymentProvider;
  externalId: string;
  service: string;
  version: string;
  environment: string;
  status: DeploymentStatusValue;
  commitSha: string;
  commitRef: string;
  actorHash: string;
  url: string;
  eventTime: string; // ISO 8601 — when this transition happened
  startedAt: string; // ISO 8601
  finishedAt: string | null; // ISO 8601 or null
  durationMs: number;
  metadata: string; // JSON string
}

/** ClickHouse writer for the append-only deployment event timeline. */
export interface IDeploymentEventWriteRepository {
  append(rows: DeploymentEventRow[]): Promise<void>;
}
