import { FlareMetadata } from "../../domain/repositories/IFlareRepository";

/**
 * The flare shape exposed on the JWT read API. A deliberate allow-list: it drops
 * internal fields that dashboard users have no need for and that should not leak
 * — `agentKeyId` (the ingesting API key's UUID), `storageBackend` (an internal
 * persistence detail) and the redundant `organizationId` (always the caller's
 * own org). Mapping through this keeps those out of every list/detail response.
 */
export interface PublicFlare {
  id: string;
  incidentRef: string | null;
  incidentId: string | null;
  filename: string;
  sizeBytes: number;
  sha256: string;
  hostname: string;
  status: string;
  createdAt: Date;
}

export function toPublicFlare(meta: FlareMetadata): PublicFlare {
  return {
    id: meta.id,
    incidentRef: meta.incidentRef,
    incidentId: meta.incidentId,
    filename: meta.filename,
    sizeBytes: meta.sizeBytes,
    sha256: meta.sha256,
    hostname: meta.hostname,
    status: meta.status,
    createdAt: meta.createdAt,
  };
}
