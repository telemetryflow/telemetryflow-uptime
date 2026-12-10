/**
 * IRM Flare ingest — shared limits and identifiers.
 *
 * A flare is the TFO Agent's redacted diagnostic bundle (see the agent's
 * docs/FLARE.md and docs/api-reference/irm-flare-ingest.md). These bounds are the
 * platform-side enforcement of that contract.
 */

/**
 * Hard cap on an accepted flare archive. The agent stages at most ~50 MiB before
 * zipping (`defaultMaxBytes = 50<<20`), so 64 MiB leaves headroom while bounding
 * the in-memory multipart buffer per request.
 */
export const MAX_FLARE_BYTES = 64 * 1024 * 1024;

/**
 * Dedicated per-organization ingest throttle. The ingestion key's own guard
 * enforces the OTLP-scale limit; flares are rare, so this tighter cap stops a
 * leaked key from flooding flare storage. Mirrors the deployment-ingest pattern.
 */
export const FLARE_INGEST_LIMIT = 10;
export const FLARE_INGEST_WINDOW_MS = 60_000;

/** Storage backend marker persisted on each row (v1 stores bytes in PostgreSQL). */
export const FLARE_STORAGE_DB = "db";

/**
 * Lifecycle status of a stored flare — the ONLY valid status strings (shared
 * contract with the frontend):
 *  - `received`   : stored, not yet integrity-checked (initial state).
 *  - `scanned`    : passed the post-ingest integrity re-check.
 *  - `quarantined`: failed the integrity re-check (corrupt/altered bytes).
 */
export const FLARE_STATUS_RECEIVED = "received";
export const FLARE_STATUS_SCANNED = "scanned";
export const FLARE_STATUS_QUARANTINED = "quarantined";

/**
 * Retention: soft-delete flares older than this many days. `0`/negative disables
 * retention. Override with env `FLARE_RETENTION_DAYS`.
 */
export const DEFAULT_FLARE_RETENTION_DAYS = 30;

/**
 * Per-organization quota (enforced at ingest). `0` disables a given cap.
 *  - count cap  → env `FLARE_MAX_PER_ORG` (default 100)
 *  - bytes cap  → env `FLARE_MAX_BYTES_PER_ORG` (default 0 = disabled)
 * Over-quota ingests are REJECTED (429) — never silently evicting a stored
 * flare that may be tied to an open incident; retention ages flares out instead.
 */
export const DEFAULT_FLARE_MAX_PER_ORG = 100;
export const DEFAULT_FLARE_MAX_BYTES_PER_ORG = 0;
