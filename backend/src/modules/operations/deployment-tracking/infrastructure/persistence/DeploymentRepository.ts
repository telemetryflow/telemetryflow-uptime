import { Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import {
  IDeploymentRepository,
  DEPLOYMENT_REPOSITORY,
  DeploymentUpsertInput,
  DeploymentUpsertResult,
  DeploymentListFilter,
} from "../../domain/repositories/IDeploymentRepository";
import { DeploymentRecord } from "../../domain/types";
import { assertTransition } from "../../domain/DeploymentStatus";
import { DeploymentEntity } from "./entities";

/**
 * PostgreSQL repository for the `deployments` state table (guidelines §2).
 *
 * `upsert` is atomic (one transaction) and idempotent on
 * `(tenant_id, provider, external_id)`: first sighting creates the row; a repeat
 * with the SAME status updates mutable fields only (no transition); a DIFFERENT
 * status is validated by the state-machine (illegal → DomainError → HTTP 400).
 *
 * RUNTIME-VERIFY (backend/CLAUDE.md): the upsert/transaction + list query compile
 * but have NOT run against a live PostgreSQL this session.
 */
@Injectable()
export class DeploymentRepository implements IDeploymentRepository {
  private readonly logger = new Logger(DeploymentRepository.name);

  constructor(
    @InjectRepository(DeploymentEntity)
    private readonly deployments: Repository<DeploymentEntity>,
  ) {}

  private toDate(iso: string | null): Date | null {
    return iso ? new Date(iso) : null;
  }

  private toRecord(e: DeploymentEntity): DeploymentRecord {
    return {
      id: e.id,
      tenantId: e.tenantId,
      workspaceId: e.workspaceId,
      projectId: e.projectId,
      provider: e.provider,
      externalId: e.externalId,
      service: e.service,
      version: e.version,
      environment: e.environment,
      status: e.status,
      commitSha: e.commitSha,
      commitRef: e.commitRef,
      actorHash: e.actorHash,
      url: e.url,
      startedAt: e.startedAt ? e.startedAt.toISOString() : null,
      finishedAt: e.finishedAt ? e.finishedAt.toISOString() : null,
      metadata: e.metadata ?? {},
      createdAt: e.createdAt.toISOString(),
      updatedAt: e.updatedAt.toISOString(),
    };
  }

  /** Mutable (non-key, non-status) fields carried on every upsert. */
  private mutableFields(input: DeploymentUpsertInput): Partial<DeploymentEntity> {
    return {
      service: input.service,
      version: input.version,
      environment: input.environment,
      commitSha: input.commitSha,
      commitRef: input.commitRef,
      actorHash: input.actorHash,
      url: input.url,
      startedAt: this.toDate(input.startedAt),
      finishedAt: this.toDate(input.finishedAt),
      metadata: input.metadata ?? {},
    };
  }

  async upsert(input: DeploymentUpsertInput): Promise<DeploymentUpsertResult> {
    return this.deployments.manager.transaction(async (em) => {
      const repo = em.getRepository(DeploymentEntity);

      const existing = await repo.findOne({
        where: {
          tenantId: input.tenantId,
          provider: input.provider,
          externalId: input.externalId,
        },
      });

      if (!existing) {
        const entity = repo.create({
          tenantId: input.tenantId,
          workspaceId: input.workspaceId,
          projectId: input.projectId,
          provider: input.provider,
          externalId: input.externalId,
          status: input.status,
          ...this.mutableFields(input),
        });
        try {
          const saved = await repo.save(entity);
          return {
            id: saved.id,
            created: true,
            previousStatus: null,
            status: saved.status,
            statusChanged: true,
          };
        } catch {
          // Lost a create race — fall through to update the winner.
          const winner = await repo.findOne({
            where: {
              tenantId: input.tenantId,
              provider: input.provider,
              externalId: input.externalId,
            },
          });
          if (!winner) {
            throw new Error(
              `Failed to resolve/create deployment ${input.provider}:${input.externalId}`,
            );
          }
          return this.applyUpdate(repo, winner, input);
        }
      }

      return this.applyUpdate(repo, existing, input);
    });
  }

  private async applyUpdate(
    repo: Repository<DeploymentEntity>,
    existing: DeploymentEntity,
    input: DeploymentUpsertInput,
  ): Promise<DeploymentUpsertResult> {
    const previousStatus = existing.status;

    // Idempotent replay of the same status: update mutable fields only.
    if (input.status === previousStatus) {
      await repo.update(existing.id, this.mutableFields(input));
      return {
        id: existing.id,
        created: false,
        previousStatus,
        status: previousStatus,
        statusChanged: false,
      };
    }

    // Different status: enforce the state-machine (throws DomainError on illegal).
    assertTransition(previousStatus, input.status);
    await repo.update(existing.id, {
      status: input.status,
      ...this.mutableFields(input),
    });
    return {
      id: existing.id,
      created: false,
      previousStatus,
      status: input.status,
      statusChanged: true,
    };
  }

  async findById(
    tenantId: string,
    id: string,
  ): Promise<DeploymentRecord | null> {
    const row = await this.deployments.findOne({ where: { id, tenantId } });
    return row ? this.toRecord(row) : null;
  }

  async list(
    filter: DeploymentListFilter,
  ): Promise<{ items: DeploymentRecord[]; total: number }> {
    const qb = this.deployments
      .createQueryBuilder("d")
      .where("d.tenant_id = :tenantId", { tenantId: filter.tenantId });

    if (filter.projectId)
      qb.andWhere("d.project_id = :projectId", { projectId: filter.projectId });
    if (filter.service)
      qb.andWhere("d.service = :service", { service: filter.service });
    if (filter.environment)
      qb.andWhere("d.environment = :environment", {
        environment: filter.environment,
      });
    if (filter.provider)
      qb.andWhere("d.provider = :provider", { provider: filter.provider });
    if (filter.status)
      qb.andWhere("d.status = :status", { status: filter.status });

    qb.orderBy("d.started_at", "DESC", "NULLS LAST")
      .addOrderBy("d.created_at", "DESC");

    const total = await qb.getCount();
    const rows = await qb.skip(filter.offset).take(filter.limit).getMany();

    return { items: rows.map((r) => this.toRecord(r)), total };
  }
}

export { DEPLOYMENT_REPOSITORY };
