import { Injectable, Logger } from "@nestjs/common";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import {
  IDeploymentEventWriteRepository,
  DEPLOYMENT_EVENT_WRITE_REPOSITORY,
  DeploymentEventRow,
} from "../../domain/repositories/IDeploymentEventWriteRepository";

/**
 * ClickHouse writer for the append-only `deployment_events` timeline
 * (guidelines §2). One row per status transition. ISO 8601 timestamps are
 * inserted directly (ClickHouse parses them into the DateTime64 columns on
 * JSONEachRow insert), mirroring the error_events write path.
 *
 * RUNTIME-VERIFY (backend/CLAUDE.md): this INSERT compiles but has NOT run
 * against a live ClickHouse this session — confirm a row lands
 * (`SELECT count() FROM deployment_events`) and the DateTime64 columns parse the
 * ISO input before production.
 */
@Injectable()
export class DeploymentEventWriteRepository
  implements IDeploymentEventWriteRepository
{
  private readonly logger = new Logger(DeploymentEventWriteRepository.name);

  constructor(private readonly clickhouse: ClickHouseService) {}

  private toInsertObject(row: DeploymentEventRow): Record<string, unknown> {
    return {
      tenant_id: row.tenantId,
      workspace_id: row.workspaceId,
      project_id: row.projectId,
      deployment_id: row.deploymentId,
      provider: row.provider,
      external_id: row.externalId,
      service: row.service,
      version: row.version,
      environment: row.environment,
      status: row.status,
      commit_sha: row.commitSha,
      commit_ref: row.commitRef,
      actor_hash: row.actorHash,
      url: row.url,
      event_time: row.eventTime,
      started_at: row.startedAt,
      finished_at: row.finishedAt, // null allowed (Nullable column)
      duration_ms: row.durationMs,
      metadata: row.metadata,
    };
  }

  async append(rows: DeploymentEventRow[]): Promise<void> {
    if (rows.length === 0) return;
    try {
      await this.clickhouse.getClient().insert({
        table: this.clickhouse.qualifyTable("deployment_events"),
        values: rows.map((r) => this.toInsertObject(r)),
        format: "JSONEachRow",
        clickhouse_settings: {
          async_insert: 1,
          wait_for_async_insert: 0,
        },
      });
    } catch (error) {
      this.logger.error(
        `append deployment_events failed: ${(error as Error).message}`,
        (error as Error).stack,
      );
      throw error;
    }
  }
}

export { DEPLOYMENT_EVENT_WRITE_REPOSITORY };
