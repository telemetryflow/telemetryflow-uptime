export const FLARE_REPOSITORY = Symbol("FLARE_REPOSITORY");

/** Everything needed to persist one received flare (archive bytes included). */
export interface FlareRecordInput {
  organizationId: string;
  incidentRef: string | null;
  incidentId: string | null;
  filename: string;
  sizeBytes: number;
  sha256: string;
  hostname: string;
  agentKeyId: string;
  storageBackend: string;
  archive: Buffer;
}

/** Row metadata WITHOUT the archive bytes (the list/detail projection). */
export interface FlareMetadata {
  id: string;
  organizationId: string;
  incidentRef: string | null;
  incidentId: string | null;
  filename: string;
  sizeBytes: number;
  sha256: string;
  hostname: string;
  agentKeyId: string;
  storageBackend: string;
  status: string;
  createdAt: Date;
}

/** The archive bytes plus the minimum needed to serve a download. */
export interface FlareArchive {
  filename: string;
  sizeBytes: number;
  sha256: string;
  archive: Buffer;
}

export interface FindFlaresOptions {
  page?: number;
  pageSize?: number;
  incidentRef?: string;
}

/**
 * Persistence port for flares. Every method is organization-scoped — the org is
 * always a parameter, never read from the row by the caller, so a flare can only
 * be read back by the tenant that produced it (no cross-tenant access).
 */
export interface IFlareRepository {
  create(input: FlareRecordInput): Promise<FlareMetadata>;
  /** The existing flare for (org, sha256), if any — the idempotency anchor. */
  findByChecksum(
    organizationId: string,
    sha256: string,
  ): Promise<FlareMetadata | null>;
  findById(organizationId: string, id: string): Promise<FlareMetadata | null>;
  /** Loads the archive bytes (the only path that selects the bytea column). */
  findArchive(
    organizationId: string,
    id: string,
  ): Promise<FlareArchive | null>;
  findByOrganization(
    organizationId: string,
    options?: FindFlaresOptions,
  ): Promise<{ items: FlareMetadata[]; total: number }>;

  // ── Quota (per-org caps enforced at ingest) ─────────────────────────────
  /** Count of live (not soft-deleted) flares for an org. */
  countByOrganization(organizationId: string): Promise<number>;
  /** Total bytes of live flares for an org. */
  sumBytesByOrganization(organizationId: string): Promise<number>;

  // ── Retention (scheduled sweep) ─────────────────────────────────────────
  /** Soft-delete every flare created before `cutoff`; returns the affected count. */
  softDeleteOlderThan(cutoff: Date): Promise<number>;

  // ── Async scan worker ───────────────────────────────────────────────────
  /** Oldest flares still awaiting an integrity scan (status `received`). */
  findPendingScan(
    limit: number,
  ): Promise<Array<{ id: string; organizationId: string }>>;
  /** Org-scoped status transition; returns true when a row was updated. */
  updateStatus(
    organizationId: string,
    id: string,
    status: string,
  ): Promise<boolean>;
}
