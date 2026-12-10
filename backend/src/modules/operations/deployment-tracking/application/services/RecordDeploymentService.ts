import { Inject, Injectable, Logger } from "@nestjs/common";
import { EventBus } from "@nestjs/cqrs";
import {
  IDeploymentRepository,
  DEPLOYMENT_REPOSITORY,
} from "../../domain/repositories/IDeploymentRepository";
import {
  IDeploymentEventWriteRepository,
  DEPLOYMENT_EVENT_WRITE_REPOSITORY,
  DeploymentEventRow,
} from "../../domain/repositories/IDeploymentEventWriteRepository";
import { CanonicalDeploymentEvent } from "../../domain/types";
import { isFailure } from "../../domain/DeploymentStatus";
import {
  DeploymentRecordedEvent,
  DeploymentStatusChangedEvent,
  DeploymentSucceededEvent,
  DeploymentFailedEvent,
} from "../../domain/events";

export interface RecordDeploymentResult {
  deploymentId: string;
  created: boolean;
  statusChanged: boolean;
  status: string;
}

/**
 * RecordDeploymentService — the deployment write/command path (guidelines §2).
 *
 * Upserts the PostgreSQL state (idempotent + state-machine enforced), appends a
 * ClickHouse timeline row for real transitions, and publishes the matching
 * `deployments.*` domain events over the EventBus (NATS) so Error Tracking
 * (release correlation) and Alerting (DORA) can react without importing this
 * module. The ClickHouse append is fail-soft: a timeline-store outage must not
 * fail a deployment that is already recorded in PostgreSQL (markers/DORA degrade,
 * the record stands).
 */
@Injectable()
export class RecordDeploymentService {
  private readonly logger = new Logger(RecordDeploymentService.name);

  constructor(
    @Inject(DEPLOYMENT_REPOSITORY)
    private readonly deployments: IDeploymentRepository,
    @Inject(DEPLOYMENT_EVENT_WRITE_REPOSITORY)
    private readonly timeline: IDeploymentEventWriteRepository,
    private readonly eventBus: EventBus,
  ) {}

  async record(
    input: CanonicalDeploymentEvent,
  ): Promise<RecordDeploymentResult> {
    const result = await this.deployments.upsert(input);

    // Only real transitions (create or status change) append a timeline row +
    // emit events; an idempotent same-status replay is a no-op downstream.
    if (result.statusChanged) {
      await this.appendTimeline(input, result.id);
      this.publishEvents(input, result.id, result.previousStatus);
    }

    return {
      deploymentId: result.id,
      created: result.created,
      statusChanged: result.statusChanged,
      status: result.status,
    };
  }

  private async appendTimeline(
    input: CanonicalDeploymentEvent,
    deploymentId: string,
  ): Promise<void> {
    const eventTime =
      input.finishedAt ?? input.startedAt ?? new Date().toISOString();
    const row: DeploymentEventRow = {
      tenantId: input.tenantId,
      workspaceId: input.workspaceId,
      projectId: input.projectId,
      deploymentId,
      provider: input.provider,
      externalId: input.externalId,
      service: input.service,
      version: input.version,
      environment: input.environment,
      status: input.status,
      commitSha: input.commitSha ?? "",
      commitRef: input.commitRef ?? "",
      actorHash: input.actorHash ?? "",
      url: input.url ?? "",
      eventTime,
      startedAt: input.startedAt ?? eventTime,
      finishedAt: input.finishedAt,
      durationMs: this.durationMs(input.startedAt, input.finishedAt),
      metadata: JSON.stringify(input.metadata ?? {}),
    };
    try {
      await this.timeline.append([row]);
    } catch (error) {
      this.logger.warn(
        `timeline append failed for ${deploymentId} (state recorded, marker/DORA degraded): ${(error as Error).message}`,
      );
    }
  }

  private publishEvents(
    input: CanonicalDeploymentEvent,
    deploymentId: string,
    previousStatus: string | null,
  ): void {
    if (previousStatus === null) {
      this.eventBus.publish(
        new DeploymentRecordedEvent(
          input.tenantId,
          input.projectId,
          deploymentId,
          input.provider,
          input.service,
          input.version,
          input.environment,
          input.status,
        ),
      );
    } else {
      this.eventBus.publish(
        new DeploymentStatusChangedEvent(
          input.tenantId,
          input.projectId,
          deploymentId,
          input.service,
          input.version,
          previousStatus as DeploymentStatusChangedEvent["previousStatus"],
          input.status,
        ),
      );
    }

    if (input.status === "success") {
      this.eventBus.publish(
        new DeploymentSucceededEvent(
          input.tenantId,
          input.projectId,
          deploymentId,
          input.service,
          input.version,
          input.environment,
          input.commitSha,
          input.commitRef,
          input.finishedAt,
        ),
      );
    } else if (isFailure(input.status)) {
      this.eventBus.publish(
        new DeploymentFailedEvent(
          input.tenantId,
          input.projectId,
          deploymentId,
          input.service,
          input.version,
          input.environment,
          input.status,
          input.finishedAt,
        ),
      );
    }
  }

  private durationMs(
    startedAt: string | null,
    finishedAt: string | null,
  ): number {
    if (!startedAt || !finishedAt) return 0;
    const ms = new Date(finishedAt).getTime() - new Date(startedAt).getTime();
    return Number.isFinite(ms) && ms > 0 ? ms : 0;
  }
}
