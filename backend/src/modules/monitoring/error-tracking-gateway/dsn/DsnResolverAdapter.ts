import { Inject, Injectable } from "@nestjs/common";
import {
  IErrorProjectRepository,
  ERROR_PROJECT_REPOSITORY,
} from "../../error-tracking/domain/repositories/IErrorProjectRepository";
import { IDsnResolverPort, ResolvedProject } from "./IDsnResolverPort";

/**
 * Real DSN resolver (spec §14.3) — maps a Sentry DSN public key to its owning
 * tenant/project by looking up `error_projects.sentry_public_key` (via the
 * Error Tracking project repository, which caches by key). Replaces the
 * accept-any stub now that projects carry a generated public key (default
 * project seed + auto-created projects). Unknown keys resolve to null → the
 * gateway returns 401. RUNTIME-VERIFY the lookup against live PostgreSQL.
 */
@Injectable()
export class DsnResolverAdapter implements IDsnResolverPort {
  constructor(
    @Inject(ERROR_PROJECT_REPOSITORY)
    private readonly projects: IErrorProjectRepository,
  ) {}

  async resolve(publicKey: string): Promise<ResolvedProject | null> {
    const project = await this.projects.findByPublicKey(publicKey);
    if (!project) return null;
    return {
      tenantId: project.tenantId,
      projectId: project.id,
      publicKey,
    };
  }
}
