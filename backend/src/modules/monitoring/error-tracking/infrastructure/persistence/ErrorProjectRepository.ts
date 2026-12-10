import { Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { randomBytes } from "crypto";
import {
  IErrorProjectRepository,
  ERROR_PROJECT_REPOSITORY,
  ResolvedErrorProject,
} from "../../domain/repositories/IErrorProjectRepository";
import { ErrorProjectEntity } from "./entities";

/**
 * PostgreSQL repository for `error_projects` (spec §6.3).
 *
 * Resolves the owning project for native OTLP ingest (by service+environment,
 * find-or-create) and for the Sentry DSN gateway (by public key). A small
 * in-process cache keyed by `tenant:service:env` and by public key avoids a DB
 * hit per event on the hot ingest path (projects change rarely; cache holds ids
 * only). RUNTIME-VERIFY the find-or-create insert against live PostgreSQL.
 */
@Injectable()
export class ErrorProjectRepository implements IErrorProjectRepository {
  private readonly logger = new Logger(ErrorProjectRepository.name);
  private readonly byServiceEnv = new Map<string, ResolvedErrorProject>();
  private readonly byKey = new Map<string, ResolvedErrorProject>();

  constructor(
    @InjectRepository(ErrorProjectEntity)
    private readonly projects: Repository<ErrorProjectEntity>,
  ) {}

  private toResolved(e: ErrorProjectEntity): ResolvedErrorProject {
    return {
      id: e.id,
      tenantId: e.tenantId,
      workspaceId: e.workspaceId,
      service: e.service,
      environment: e.environment,
    };
  }

  async findOrCreateByServiceEnv(
    tenantId: string,
    service: string,
    environment: string,
  ): Promise<ResolvedErrorProject> {
    const svc = service || "unknown";
    const env = environment || "production";
    const cacheKey = `${tenantId}:${svc}:${env}`;
    const cached = this.byServiceEnv.get(cacheKey);
    if (cached) return cached;

    // single-org TDID: workspace falls back to the tenant/org id (matches the seed).
    const workspaceId = tenantId;

    const existing = await this.projects.findOne({
      where: { tenantId, workspaceId, service: svc, environment: env },
    });
    if (existing) {
      const resolved = this.toResolved(existing);
      this.byServiceEnv.set(cacheKey, resolved);
      return resolved;
    }

    // First sighting — create the project (idempotent on the unique tuple).
    const created = this.projects.create({
      tenantId,
      workspaceId,
      service: svc,
      environment: env,
      sentryPublicKey: randomBytes(16).toString("hex"),
      settings: { sampleRate: 1, autoCreated: true },
    });
    try {
      const saved = await this.projects.save(created);
      const resolved = this.toResolved(saved);
      this.byServiceEnv.set(cacheKey, resolved);
      return resolved;
    } catch {
      // Lost a create race — re-read the winner.
      const winner = await this.projects.findOne({
        where: { tenantId, workspaceId, service: svc, environment: env },
      });
      if (winner) {
        const resolved = this.toResolved(winner);
        this.byServiceEnv.set(cacheKey, resolved);
        return resolved;
      }
      throw new Error(
        `Failed to resolve/create error project for ${cacheKey}`,
      );
    }
  }

  async findByPublicKey(publicKey: string): Promise<ResolvedErrorProject | null> {
    if (!publicKey) return null;
    const cached = this.byKey.get(publicKey);
    if (cached) return cached;

    const row = await this.projects.findOne({
      where: { sentryPublicKey: publicKey },
    });
    if (!row) return null;
    const resolved = this.toResolved(row);
    this.byKey.set(publicKey, resolved);
    return resolved;
  }

  async findById(
    tenantId: string,
    id: string,
  ): Promise<ErrorProjectEntity | null> {
    return this.projects.findOne({ where: { id, tenantId } });
  }
}

export { ERROR_PROJECT_REPOSITORY };
