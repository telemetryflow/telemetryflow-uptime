import { DeploymentStatusValue } from "../types";
import { DeploymentEventRow } from "./IDeploymentEventWriteRepository";

export const DEPLOYMENT_EVENT_READ_REPOSITORY =
  "DEPLOYMENT_EVENT_READ_REPOSITORY";

/** A deploy marker for overlaying on time-series charts (guidelines §5). */
export interface DeploymentMarker {
  deploymentId: string;
  service: string;
  version: string;
  environment: string;
  status: DeploymentStatusValue;
  /** UTC epoch milliseconds — marker x-position on a time axis. */
  atMs: number;
}

/** ClickHouse reader for the deployment event timeline + chart markers. */
export interface IDeploymentEventReadRepository {
  /** All status transitions for one deployment, oldest-first (tenant-scoped). */
  timeline(
    tenantId: string,
    deploymentId: string,
  ): Promise<DeploymentEventRow[]>;

  /**
   * Deploy markers within a time window for a tenant (optionally one service),
   * for chart overlays. Times are ISO 8601; the CH layer uses
   * `parseDateTime64BestEffort` / `now64(3)`.
   */
  markers(params: {
    tenantId: string;
    service?: string;
    environment?: string;
    fromTime: string;
    toTime: string;
    limit: number;
  }): Promise<DeploymentMarker[]>;
}
