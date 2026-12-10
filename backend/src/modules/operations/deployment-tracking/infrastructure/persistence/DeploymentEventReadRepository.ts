import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import {
  IDeploymentEventReadRepository,
  DEPLOYMENT_EVENT_READ_REPOSITORY,
  DeploymentMarker,
} from "../../domain/repositories/IDeploymentEventReadRepository";
import {
  DeploymentEventRow,
} from "../../domain/repositories/IDeploymentEventWriteRepository";
import {
  DeploymentProvider,
  DeploymentStatusValue,
} from "../../domain/types";

/** Raw ClickHouse row shape (snake_case, DateTime64 → string). */
interface RawTimelineRow {
  tenant_id: string;
  workspace_id: string;
  project_id: string;
  deployment_id: string;
  provider: string;
  external_id: string;
  service: string;
  version: string;
  environment: string;
  status: string;
  commit_sha: string;
  commit_ref: string;
  actor_hash: string;
  url: string;
  event_time: string;
  started_at: string;
  finished_at: string | null;
  duration_ms: number;
  metadata: string;
}

interface RawMarkerRow {
  deployment_id: string;
  service: string;
  version: string;
  environment: string;
  status: string;
  at_ms: string | number;
}

/**
 * ClickHouse reader for the `deployment_events` timeline + chart markers
 * (guidelines §2/§5). Datetime params are wrapped with
 * `parseDateTime64BestEffort` (backend/CLAUDE.md); markers emit epoch
 * milliseconds via `toUnixTimestamp64Milli` (the column is DateTime64).
 *
 * RUNTIME-VERIFY: these queries compile but have NOT run against a live
 * ClickHouse this session — run them with representative params before "done".
 */
@Injectable()
export class DeploymentEventReadRepository
  implements IDeploymentEventReadRepository
{
  private readonly logger = new Logger(DeploymentEventReadRepository.name);

  constructor(private readonly clickhouse: ClickHouseService) {}

  async timeline(
    tenantId: string,
    deploymentId: string,
  ): Promise<DeploymentEventRow[]> {
    const table = this.clickhouse.qualifyTable("deployment_events");
    const sql = `
      SELECT
        tenant_id, workspace_id, project_id, deployment_id, provider,
        external_id, service, version, environment, status,
        commit_sha, commit_ref, actor_hash, url,
        toString(event_time)  AS event_time,
        toString(started_at)  AS started_at,
        if(isNull(finished_at), NULL, toString(finished_at)) AS finished_at,
        duration_ms, metadata
      FROM ${table}
      WHERE tenant_id = {tenant:String}
        AND deployment_id = {deploymentId:String}
      ORDER BY event_time ASC
    `;
    try {
      const result = await this.clickhouse.getClient().query({
        query: sql,
        query_params: { tenant: tenantId, deploymentId },
        format: "JSONEachRow",
      });
      const rows = (await result.json()) as RawTimelineRow[];
      return rows.map((r) => this.toEventRow(r));
    } catch (error) {
      this.logger.error(
        `timeline query failed: ${(error as Error).message}`,
        (error as Error).stack,
      );
      throw error;
    }
  }

  async markers(params: {
    tenantId: string;
    service?: string;
    environment?: string;
    fromTime: string;
    toTime: string;
    limit: number;
  }): Promise<DeploymentMarker[]> {
    const table = this.clickhouse.qualifyTable("deployment_events");
    const conditions = [
      "tenant_id = {tenant:String}",
      "event_time >= parseDateTime64BestEffort({fromTime:String}, 3)",
      "event_time <= parseDateTime64BestEffort({toTime:String}, 3)",
    ];
    const query_params: Record<string, unknown> = {
      tenant: params.tenantId,
      fromTime: params.fromTime,
      toTime: params.toTime,
      limit: params.limit,
    };
    if (params.service) {
      conditions.push("service = {service:String}");
      query_params.service = params.service;
    }
    if (params.environment) {
      conditions.push("environment = {environment:String}");
      query_params.environment = params.environment;
    }

    const sql = `
      SELECT
        deployment_id, service, version, environment, status,
        toUnixTimestamp64Milli(event_time) AS at_ms
      FROM ${table}
      WHERE ${conditions.join(" AND ")}
      ORDER BY event_time ASC
      LIMIT {limit:UInt32}
    `;
    try {
      const result = await this.clickhouse.getClient().query({
        query: sql,
        query_params,
        format: "JSONEachRow",
      });
      const rows = (await result.json()) as RawMarkerRow[];
      return rows.map((r) => ({
        deploymentId: r.deployment_id,
        service: r.service,
        version: r.version,
        environment: r.environment,
        status: r.status as DeploymentStatusValue,
        atMs: Number(r.at_ms),
      }));
    } catch (error) {
      this.logger.error(
        `markers query failed: ${(error as Error).message}`,
        (error as Error).stack,
      );
      throw error;
    }
  }

  private toEventRow(r: RawTimelineRow): DeploymentEventRow {
    return {
      tenantId: r.tenant_id,
      workspaceId: r.workspace_id,
      projectId: r.project_id,
      deploymentId: r.deployment_id,
      provider: r.provider as DeploymentProvider,
      externalId: r.external_id,
      service: r.service,
      version: r.version,
      environment: r.environment,
      status: r.status as DeploymentStatusValue,
      commitSha: r.commit_sha,
      commitRef: r.commit_ref,
      actorHash: r.actor_hash,
      url: r.url,
      eventTime: r.event_time,
      startedAt: r.started_at,
      finishedAt: r.finished_at,
      durationMs: Number(r.duration_ms),
      metadata: r.metadata,
    };
  }
}

export { DEPLOYMENT_EVENT_READ_REPOSITORY };
