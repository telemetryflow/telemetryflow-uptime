// Flares API client — agent diagnostic bundles (IRM flares).
//
// Read side of the platform flare feature: list, detail, and binary download.
// Uses `iamClient` whose base already includes `/api/v2`, so paths here are
// base-relative (`/irm/flares`) and MUST NOT re-prefix `/api/v2`.
//
// The JSON shape mirrors the backend `PublicFlare` projection exactly
// (FlaresController → toPublicFlare): it never exposes agentKeyId,
// storageBackend or organizationId. The mock data mirrors the backend
// mock-only seed (MockFlaresSeed) one-for-one so mock mode matches a seeded
// demo database.
import { iamClient } from "./iam";
import { config } from "@/config";

const BASE = "/irm";

/** Lifecycle status of a stored flare (backend enum, all three rendered in UI). */
export type FlareStatus = "received" | "scanned" | "quarantined";

/**
 * Public, org-safe projection of a stored flare — identical to the backend
 * `PublicFlare` returned by the list/detail endpoints.
 */
export interface PublicFlare {
  id: string;
  incidentRef: string | null;
  incidentId: string | null;
  filename: string;
  sizeBytes: number;
  sha256: string;
  hostname: string;
  status: FlareStatus;
  createdAt: string;
}

export interface ListFlaresResponse {
  items: PublicFlare[];
  total: number;
}

export interface ListFlaresParams {
  page?: number;
  pageSize?: number;
  incidentRef?: string;
}

/** True when a flare is tied to an incident (ref is the v1 signal; id reserved). */
export function isFlareLinked(flare: PublicFlare): boolean {
  return Boolean(flare.incidentRef || flare.incidentId);
}

// ── Mock data (config.useMock) ───────────────────────────────────────────────
// Mirrors backend MockFlaresSeed EXACTLY: three flares per org —
//   web-01.tdid.internal      · INC-4821 · received
//   db-primary.tdid.internal  · (no incident) · scanned
//   collector-02.tdid.internal· INC-4792 · received
// sizeBytes/sha256 are representative demo values (mock only).
const MINUTE = 60_000;
const nowMinus = (mins: number) => new Date(Date.now() - mins * MINUTE).toISOString();

export const mockFlares: PublicFlare[] = [
  {
    id: "f1a20000-0000-4000-8000-0000000000a1",
    incidentRef: "INC-4821",
    incidentId: null,
    filename: "flare-web-01-20261205-061500.zip",
    sizeBytes: 1_842_311,
    sha256: "9f2c4a7b1e8d0c5f3a6b9d2e7c1f4a8b0d3e6c9f2a5b8d1e4c7f0a3b6d9e2c5f",
    hostname: "web-01.tdid.internal",
    status: "received",
    createdAt: nowMinus(18),
  },
  {
    id: "f1a20000-0000-4000-8000-0000000000a2",
    incidentRef: null,
    incidentId: null,
    filename: "flare-db-primary-20261205-054200.zip",
    sizeBytes: 3_215_880,
    sha256: "3e6c9f2a5b8d1e4c7f0a3b6d9e2c5f8b1d4a7c0f3e6b9d2a5c8f1e4b7d0a3c6f",
    hostname: "db-primary.tdid.internal",
    status: "scanned",
    createdAt: nowMinus(96),
  },
  {
    id: "f1a20000-0000-4000-8000-0000000000a3",
    incidentRef: "INC-4792",
    incidentId: null,
    filename: "flare-collector-02-20261205-050900.zip",
    sizeBytes: 987_540,
    sha256: "7c1f4a8b0d3e6c9f2a5b8d1e4c7f0a3b6d9e2c5f8b1d4a7c0f3e6b9d2a5c8f1e",
    hostname: "collector-02.tdid.internal",
    status: "received",
    createdAt: nowMinus(132),
  },
];

export const flaresApi = {
  async list(params: ListFlaresParams = {}): Promise<ListFlaresResponse> {
    if (config.useMock) {
      return { items: mockFlares, total: mockFlares.length };
    }
    return iamClient.get(`${BASE}/flares`, { params });
  },

  async getById(id: string): Promise<PublicFlare> {
    if (config.useMock) {
      const found = mockFlares.find((f) => f.id === id);
      if (!found) throw new Error("Flare not found");
      return found;
    }
    return iamClient.get(`${BASE}/flares/${id}`);
  },

  /**
   * Download the raw flare archive (zip) as a Blob via the JWT-gated endpoint.
   * In mock mode returns a tiny placeholder blob so the UI flow is exercisable.
   */
  async download(id: string): Promise<Blob> {
    if (config.useMock) {
      return new Blob([`mock flare archive ${id}`], { type: "application/zip" });
    }
    return iamClient.get(`${BASE}/flares/${id}/download`, { responseType: "blob" });
  },
};
