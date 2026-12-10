import { ErrorProjectEntity } from "../../infrastructure/persistence/entities";

export const ERROR_PROJECT_REPOSITORY = "ERROR_PROJECT_REPOSITORY";

/** Resolved project identity for the ingest context (spec §6.3). */
export interface ResolvedErrorProject {
  id: string;
  tenantId: string;
  workspaceId: string;
  service: string;
  environment: string;
}

/**
 * PostgreSQL repository for `error_projects` (spec §6.3). Resolves the owning
 * project for native OTLP ingest (by service+environment, auto-created on first
 * sighting like Sentry) and for the Sentry DSN gateway (by public key).
 */
export interface IErrorProjectRepository {
  /**
   * Find the project for a service+environment within a tenant, creating it on
   * first sighting (idempotent on the unique tuple). workspace defaults to the
   * tenant id for single-org TDID. Auto-created projects get a generated DSN key.
   */
  findOrCreateByServiceEnv(
    tenantId: string,
    service: string,
    environment: string,
  ): Promise<ResolvedErrorProject>;

  /** Resolve a project by its Sentry DSN public key (gateway auth). Null if unknown. */
  findByPublicKey(publicKey: string): Promise<ResolvedErrorProject | null>;

  /** Raw entity by id within a tenant (null when absent). */
  findById(tenantId: string, id: string): Promise<ErrorProjectEntity | null>;
}
