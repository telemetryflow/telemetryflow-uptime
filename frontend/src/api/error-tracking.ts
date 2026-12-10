/**
 * Error Tracking API client — Signals → APM → Error Tracking (Phase 1).
 *
 * Read/write over `/api/v2/errors/*` (JWT + API-key auth, tenant-scoped). Issue
 * STATE lives in PostgreSQL; event aggregates come from ClickHouse — the backend
 * joins them. This client is tolerant of snake_case (Sentry-style, per the spec
 * JSON) OR camelCase responses via `normalizeIssue`/`normalizeEvent`, so the
 * frontend never drifts from the backend's exact casing.
 */
import { collectorClient } from "./collector";
import { config } from "@/config";

// ==================== ENDPOINTS ====================

export const ERROR_TRACKING_ENDPOINTS = {
  LIST_ISSUES: "/api/v2/errors/issues",
  GET_ISSUE: (id: string) => `/api/v2/errors/issues/${encodeURIComponent(id)}`,
  PATCH_ISSUE: (id: string) => `/api/v2/errors/issues/${encodeURIComponent(id)}`,
  BULK_PATCH_ISSUES: "/api/v2/errors/issues",
  MERGE_ISSUES: "/api/v2/errors/issues/merge",
  UNMERGE_ISSUE: (id: string) =>
    `/api/v2/errors/issues/${encodeURIComponent(id)}/unmerge`,
  ISSUE_EVENTS: (id: string) =>
    `/api/v2/errors/issues/${encodeURIComponent(id)}/events`,
  ISSUE_EVENT: (id: string, eventId: string) =>
    `/api/v2/errors/issues/${encodeURIComponent(id)}/events/${encodeURIComponent(eventId)}`,
  ISSUE_ACTIVITY: (id: string) =>
    `/api/v2/errors/issues/${encodeURIComponent(id)}/activity`,
  ISSUE_COMMENTS: (id: string) =>
    `/api/v2/errors/issues/${encodeURIComponent(id)}/comments`,
  ISSUE_AI_SUMMARY: (id: string) =>
    `/api/v2/errors/issues/${encodeURIComponent(id)}/ai-summary`,
  // Phase 2 — Releases + Sentry integration
  LIST_RELEASES: "/api/v2/errors/releases",
  GET_RELEASE: (version: string) =>
    `/api/v2/errors/releases/${encodeURIComponent(version)}`,
  RELEASE_ARTIFACTS: (version: string) =>
    `/api/v2/errors/releases/${encodeURIComponent(version)}/artifacts`,
  SENTRY_INTEGRATION: "/api/v2/errors/integrations/sentry",
} as const;

// ==================== TYPES ====================

export type IssueState =
  | "unresolved"
  | "resolved"
  | "ignored"
  | "regressed"
  | "archived";
export type IssueSubstatus = "new" | "ongoing" | "escalating" | "regressed";
export type IssueLevel = "debug" | "info" | "warning" | "error" | "fatal";
export type IssueSource = "otlp" | "sentry_envelope" | "sentry_sync";

export interface IssueProjectRef {
  service: string;
  environment: string;
}

/** A link from an Issue to an external tracker (Sentry today; Jira later). */
export interface ExternalLink {
  source: string; // e.g. "sentry"
  id: string;
  url: string;
}

export interface ErrorIssue {
  id: string;
  shortId: string;
  title: string;
  culprit: string | null;
  level: IssueLevel;
  state: IssueState;
  substatus: IssueSubstatus | null;
  project: IssueProjectRef;
  firstSeen: string | null;
  lastSeen: string | null;
  events: number;
  users: number;
  firstRelease: string | null;
  assignee: string | null;
  sources: IssueSource[];
  trend24h: number[];
  externalLinks: ExternalLink[];
}

export interface ErrorFrame {
  module: string;
  function: string;
  filename: string;
  lineno: number;
  colno: number;
  inApp: boolean;
}

export interface ErrorEvent {
  eventId: string;
  timestamp: string | null;
  level: IssueLevel;
  exceptionType: string;
  exceptionMessage: string;
  handled: boolean;
  frames: ErrorFrame[];
  exceptionChain: string | null;
  symbolicated: boolean;
  traceId: string | null;
  spanId: string | null;
  transaction: string | null;
  release: string | null;
  host: string | null;
  k8sNamespace: string | null;
  k8sPod: string | null;
  sdkName: string | null;
  tags: Record<string, string>;
  breadcrumbs: string | null;
}

export interface IssueActivity {
  id: string;
  type: string;
  actorId: string | null;
  data: Record<string, unknown>;
  createdAt: string | null;
}

export interface IssueListResult {
  data: ErrorIssue[];
  nextCursor: string | null;
}

export interface ListIssuesParams {
  state?: IssueState | null;
  project?: string | null;
  environment?: string | null;
  release?: string | null;
  level?: IssueLevel | null;
  assignee?: string | null;
  q?: string | null;
  from?: string;
  to?: string;
  sort?: "last_seen" | "events" | "users" | "first_seen";
  cursor?: string | null;
}

export interface PatchIssueBody {
  state?: IssueState;
  assignee?: string | null;
  priority?: string;
  ignoreUntil?: string | null;
  ignoreUntilCount?: number | null;
  resolvedInRelease?: string | null;
}

// ── Phase 2: Releases ────────────────────────────────────────────────────────

/** Symbolication readiness for a release (driven by uploaded source-map artifacts). */
export type SymbolicationStatus = "ready" | "partial" | "none";

export interface ErrorRelease {
  version: string;
  project: IssueProjectRef;
  commitSha: string | null;
  deployedAt: string | null;
  firstEventAt: string | null;
  events: number;
  users: number;
  newIssues: number;
  regressed: number;
  /** Delta in error-rate vs the previous release, as a fraction (0.12 = +12%). */
  errorRateDelta: number | null;
  /** How many source-map/debug artifacts are attached. */
  artifacts: number;
  symbolication: SymbolicationStatus;
}

export interface ReleaseListResult {
  data: ErrorRelease[];
  nextCursor: string | null;
}

export interface ListReleasesParams {
  project?: string | null;
  limit?: number;
  cursor?: string | null;
}

/** A debug artifact attached to a release (source map today; ProGuard/dSYM later). */
export type ArtifactKind = "sourcemap" | "proguard" | "dsym";

export interface ReleaseArtifact {
  id: string;
  release: string;
  kind: ArtifactKind;
  name: string;
  debugId: string | null;
  sizeBytes: number;
  uploadedAt: string | null;
  contentEncoding: string | null;
}

export interface UploadArtifactBody {
  kind: ArtifactKind;
  name: string;
  debugId?: string | null;
  /** base64 of the raw artifact bytes (e.g. the .map file). */
  content: string;
}

// ── Phase 4: AI root-cause summary ───────────────────────────────────────────

export interface IssueAiSummary {
  summary: string | null;
  generatedAt: string | null;
  cached: boolean;
}

// ── Phase 2: Sentry integration ──────────────────────────────────────────────

/** One Sentry project → TFO error-project mapping row. */
export interface SentryProjectMapping {
  sentryProject: string;
  tfoProjectId: string;
}

/**
 * Sentry integration config. The webhook signing secret is NEVER returned by the
 * API — the backend exposes only `hasSecret`. `webhookSecret` here is write-only
 * (sent on save, never populated from a GET).
 */
export interface SentryIntegration {
  enabled: boolean;
  sentryOrgSlug: string | null;
  sentryBaseUrl: string | null;
  hasSecret: boolean;
  webhookUrl: string;
  projectMap: SentryProjectMapping[];
}

export interface UpdateSentryIntegrationBody {
  enabled?: boolean;
  sentryOrgSlug?: string | null;
  sentryBaseUrl?: string | null;
  webhookSecret?: string | null;
  projectMap?: SentryProjectMapping[];
}

// ==================== NORMALIZERS (snake_case OR camelCase tolerant) ====================

type Raw = Record<string, any>;
const pick = <T>(r: Raw, ...keys: string[]): T | undefined => {
  for (const k of keys) if (r?.[k] !== undefined && r?.[k] !== null) return r[k] as T;
  return undefined;
};

export function normalizeIssue(r: Raw): ErrorIssue {
  const proj = (pick<Raw>(r, "project") ?? {}) as Raw;
  return {
    id: pick<string>(r, "id") ?? "",
    shortId: pick<string>(r, "short_id", "shortId") ?? "",
    title: pick<string>(r, "title") ?? "",
    culprit: pick<string>(r, "culprit") ?? null,
    level: (pick<IssueLevel>(r, "level") ?? "error") as IssueLevel,
    state: (pick<IssueState>(r, "state") ?? "unresolved") as IssueState,
    substatus: (pick<IssueSubstatus>(r, "substatus") ?? null) as IssueSubstatus | null,
    project: {
      service: pick<string>(proj, "service") ?? "",
      environment: pick<string>(proj, "environment") ?? "",
    },
    firstSeen: pick<string>(r, "first_seen", "firstSeen") ?? null,
    lastSeen: pick<string>(r, "last_seen", "lastSeen") ?? null,
    events: pick<number>(r, "events") ?? 0,
    users: pick<number>(r, "users") ?? 0,
    firstRelease: pick<string>(r, "first_release", "firstRelease") ?? null,
    assignee: pick<string>(r, "assignee") ?? null,
    sources: (pick<IssueSource[]>(r, "sources") ?? []) as IssueSource[],
    trend24h: (pick<number[]>(r, "trend_24h", "trend24h") ?? []) as number[],
    externalLinks: (pick<Raw[]>(r, "external_links", "externalLinks") ?? [])
      .map((l) => ({
        source: pick<string>(l, "source") ?? "",
        id: pick<string>(l, "id") ?? "",
        url: pick<string>(l, "url") ?? "",
      }))
      // Only keep http(s) links — the URL is webhook-sourced and later bound to
      // :href, so reject javascript:/data: and other unsafe schemes here.
      .filter((l) => l.source && /^https?:\/\//i.test(l.url)),
  };
}

export function normalizeRelease(r: Raw): ErrorRelease {
  const proj = (pick<Raw>(r, "project") ?? {}) as Raw;
  return {
    version: pick<string>(r, "version") ?? "",
    project: {
      service: pick<string>(proj, "service") ?? "",
      environment: pick<string>(proj, "environment") ?? "",
    },
    commitSha: pick<string>(r, "commit_sha", "commitSha") ?? null,
    deployedAt: pick<string>(r, "deployed_at", "deployedAt") ?? null,
    firstEventAt: pick<string>(r, "first_event_at", "firstEventAt") ?? null,
    events: pick<number>(r, "events") ?? 0,
    users: pick<number>(r, "users") ?? 0,
    newIssues: pick<number>(r, "new_issues", "newIssues") ?? 0,
    regressed: pick<number>(r, "regressed") ?? 0,
    errorRateDelta: pick<number>(r, "error_rate_delta", "errorRateDelta") ?? null,
    artifacts: pick<number>(r, "artifacts") ?? 0,
    symbolication: (pick<SymbolicationStatus>(r, "symbolication") ?? "none") as SymbolicationStatus,
  };
}

export function normalizeArtifact(r: Raw): ReleaseArtifact {
  return {
    id: pick<string>(r, "id") ?? "",
    release: pick<string>(r, "release", "version") ?? "",
    kind: (pick<ArtifactKind>(r, "kind") ?? "sourcemap") as ArtifactKind,
    name: pick<string>(r, "name") ?? "",
    debugId: pick<string>(r, "debug_id", "debugId") ?? null,
    sizeBytes: pick<number>(r, "size_bytes", "sizeBytes") ?? 0,
    uploadedAt: pick<string>(r, "uploaded_at", "uploadedAt") ?? null,
    contentEncoding: pick<string>(r, "content_encoding", "contentEncoding") ?? null,
  };
}

function normalizeAiSummary(r: Raw): IssueAiSummary {
  return {
    summary: pick<string>(r, "summary", "ai_summary", "aiSummary") ?? null,
    generatedAt: pick<string>(r, "generated_at", "generatedAt") ?? null,
    cached: Boolean(pick<boolean>(r, "cached") ?? false),
  };
}

function normalizeIntegration(r: Raw): SentryIntegration {
  const map = (pick<Raw[]>(r, "project_map", "projectMap") ?? []).map((m) => ({
    sentryProject: pick<string>(m, "sentry_project", "sentryProject") ?? "",
    tfoProjectId: pick<string>(m, "tfo_project_id", "tfoProjectId") ?? "",
  }));
  return {
    enabled: Boolean(pick<boolean>(r, "enabled") ?? false),
    sentryOrgSlug: pick<string>(r, "sentry_org_slug", "sentryOrgSlug") ?? null,
    sentryBaseUrl: pick<string>(r, "sentry_base_url", "sentryBaseUrl") ?? null,
    hasSecret: Boolean(pick<boolean>(r, "has_secret", "hasSecret") ?? false),
    webhookUrl: pick<string>(r, "webhook_url", "webhookUrl") ?? "",
    projectMap: map,
  };
}

export function normalizeEvent(r: Raw): ErrorEvent {
  const frames = (pick<Raw[]>(r, "frames") ?? []).map((f) => ({
    module: pick<string>(f, "module") ?? "",
    function: pick<string>(f, "function") ?? "",
    filename: pick<string>(f, "filename") ?? "",
    lineno: pick<number>(f, "lineno") ?? 0,
    colno: pick<number>(f, "colno") ?? 0,
    inApp: Boolean(pick<boolean>(f, "in_app", "inApp") ?? false),
  }));
  return {
    eventId: pick<string>(r, "event_id", "eventId") ?? "",
    timestamp: pick<string>(r, "timestamp") ?? null,
    level: (pick<IssueLevel>(r, "level") ?? "error") as IssueLevel,
    exceptionType: pick<string>(r, "exception_type", "exceptionType") ?? "",
    exceptionMessage: pick<string>(r, "exception_message", "exceptionMessage") ?? "",
    handled: Boolean(pick<boolean>(r, "handled") ?? false),
    frames,
    exceptionChain: pick<string>(r, "exception_chain", "exceptionChain") ?? null,
    symbolicated: Boolean(pick<boolean>(r, "symbolicated") ?? false),
    traceId: pick<string>(r, "trace_id", "traceId") ?? null,
    spanId: pick<string>(r, "span_id", "spanId") ?? null,
    transaction: pick<string>(r, "transaction") ?? null,
    release: pick<string>(r, "release") ?? null,
    host: pick<string>(r, "host") ?? null,
    k8sNamespace: pick<string>(r, "k8s_namespace", "k8sNamespace") ?? null,
    k8sPod: pick<string>(r, "k8s_pod", "k8sPod") ?? null,
    sdkName: pick<string>(r, "sdk_name", "sdkName") ?? null,
    tags: (pick<Record<string, string>>(r, "tags") ?? {}) as Record<string, string>,
    breadcrumbs: pick<string>(r, "breadcrumbs") ?? null,
  };
}

function normalizeActivity(r: Raw): IssueActivity {
  return {
    id: pick<string>(r, "id") ?? "",
    type: pick<string>(r, "type") ?? "",
    actorId: pick<string>(r, "actor_id", "actorId") ?? null,
    data: (pick<Record<string, unknown>>(r, "data") ?? {}) as Record<string, unknown>,
    createdAt: pick<string>(r, "created_at", "createdAt") ?? null,
  };
}

// ==================== MOCK (demo mode; brand-neutral TDID-style services) ====================

const MOCK_ISSUES: ErrorIssue[] = [
  {
    id: "mock-issue-1",
    shortId: "CHECKOUT-API-1A2",
    title: 'NullPointerException: Cannot invoke "Cart.getItems()"',
    culprit: "com.tdid.checkout.CartService.total",
    level: "error",
    state: "unresolved",
    substatus: "escalating",
    project: { service: "checkout-api", environment: "production" },
    firstSeen: "2026-11-17T08:12:44Z",
    lastSeen: "2026-11-18T12:59:03Z",
    events: 1834,
    users: 412,
    firstRelease: "2.14.0",
    assignee: null,
    sources: ["otlp"],
    trend24h: [3, 5, 2, 0, 18, 140, 220, 190, 90, 40, 12, 6],
    externalLinks: [],
  },
  {
    id: "mock-issue-2",
    shortId: "GATEWAY-7F0",
    title: "TimeoutError: upstream request timed out",
    culprit: "gateway.proxy.forward",
    level: "warning",
    state: "regressed",
    substatus: "regressed",
    project: { service: "tdid-gateway", environment: "production" },
    firstSeen: "2026-11-10T02:00:00Z",
    lastSeen: "2026-11-18T11:40:00Z",
    events: 503,
    users: 77,
    firstRelease: "1.9.3",
    assignee: null,
    sources: ["otlp", "sentry_sync"],
    trend24h: [1, 0, 2, 4, 3, 8, 12, 9, 5, 3, 2, 1],
    externalLinks: [
      { source: "sentry", id: "GATEWAY-SENTRY-42", url: "https://sentry.io/organizations/tdid/issues/4210001/" },
    ],
  },
  {
    id: "mock-issue-3",
    shortId: "CHECKOUT-API-2B4",
    title: 'DatabaseError: deadlock detected on relation "orders"',
    culprit: "com.tdid.checkout.OrderRepository.save",
    level: "fatal",
    state: "unresolved",
    substatus: "new",
    project: { service: "checkout-api", environment: "production" },
    firstSeen: "2026-11-18T09:40:00Z",
    lastSeen: "2026-11-18T12:55:00Z",
    events: 221,
    users: 61,
    firstRelease: "2.14.0",
    assignee: null,
    sources: ["otlp"],
    trend24h: [0, 0, 0, 0, 0, 2, 9, 22, 44, 60, 51, 33],
    externalLinks: [],
  },
  {
    id: "mock-issue-4",
    shortId: "GATEWAY-8A1",
    title: "ECONNRESET: socket hang up",
    culprit: "gateway.upstream.connect",
    level: "error",
    state: "ignored",
    substatus: "ongoing",
    project: { service: "tdid-gateway", environment: "production" },
    firstSeen: "2026-11-09T18:00:00Z",
    lastSeen: "2026-11-18T06:20:00Z",
    events: 95,
    users: 20,
    firstRelease: "1.9.3",
    assignee: null,
    sources: ["otlp"],
    trend24h: [2, 1, 1, 0, 1, 2, 1, 0, 1, 1, 0, 1],
    externalLinks: [],
  },
  {
    id: "mock-issue-5",
    shortId: "WEB-3C7",
    title: "TypeError: Cannot read properties of undefined (reading 'map')",
    culprit: "renderCartItems (cart.tsx)",
    level: "error",
    state: "unresolved",
    substatus: "ongoing",
    project: { service: "tfo-web", environment: "production" },
    firstSeen: "2026-11-15T10:05:00Z",
    lastSeen: "2026-11-18T12:30:00Z",
    events: 712,
    users: 268,
    firstRelease: "3.4.1",
    assignee: null,
    sources: ["otlp"],
    trend24h: [12, 9, 14, 20, 31, 48, 60, 55, 41, 30, 22, 18],
    externalLinks: [],
  },
  {
    id: "mock-issue-6",
    shortId: "PAY-9D2",
    title: "ConnectionError: Max retries exceeded to payments-gw",
    culprit: "payment_worker.gateway.charge",
    level: "warning",
    state: "resolved",
    substatus: null,
    project: { service: "payment-worker", environment: "production" },
    firstSeen: "2026-11-05T14:00:00Z",
    lastSeen: "2026-11-14T22:10:00Z",
    events: 48,
    users: 12,
    firstRelease: null,
    assignee: null,
    sources: ["otlp"],
    trend24h: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    externalLinks: [],
  },
];

const MOCK_RELEASES: ErrorRelease[] = [
  {
    version: "2.14.0",
    project: { service: "checkout-api", environment: "production" },
    commitSha: "a1b2c3d4e5f6a7b8",
    deployedAt: "2026-11-17T06:00:00Z",
    firstEventAt: "2026-11-17T08:12:44Z",
    events: 1834,
    users: 412,
    newIssues: 3,
    regressed: 1,
    errorRateDelta: 0.42,
    artifacts: 2,
    symbolication: "ready",
  },
  {
    version: "3.4.1",
    project: { service: "tfo-web", environment: "production" },
    commitSha: "c0ffee1234dead56",
    deployedAt: "2026-11-15T09:30:00Z",
    firstEventAt: "2026-11-15T10:05:00Z",
    events: 712,
    users: 268,
    newIssues: 1,
    regressed: 0,
    errorRateDelta: 0.11,
    artifacts: 2,
    symbolication: "ready",
  },
  {
    version: "2.13.2",
    project: { service: "checkout-api", environment: "production" },
    commitSha: "9f8e7d6c5b4a3210",
    deployedAt: "2026-11-12T06:00:00Z",
    firstEventAt: "2026-11-12T07:30:00Z",
    events: 640,
    users: 150,
    newIssues: 1,
    regressed: 0,
    errorRateDelta: -0.18,
    artifacts: 2,
    symbolication: "ready",
  },
  {
    version: "1.9.3",
    project: { service: "tdid-gateway", environment: "production" },
    commitSha: null,
    deployedAt: "2026-11-10T02:00:00Z",
    firstEventAt: "2026-11-10T02:40:00Z",
    events: 503,
    users: 77,
    newIssues: 0,
    regressed: 1,
    errorRateDelta: 0.05,
    artifacts: 0,
    symbolication: "none",
  },
];

const MOCK_INTEGRATION: SentryIntegration = {
  enabled: true,
  sentryOrgSlug: "tdid",
  sentryBaseUrl: "https://sentry.io",
  hasSecret: true,
  webhookUrl: "https://app.telemetryflow.id/api/v2/errors/integrations/sentry/webhook",
  projectMap: [
    { sentryProject: "checkout-frontend", tfoProjectId: "checkout-api/production" },
    { sentryProject: "gateway-edge", tfoProjectId: "tdid-gateway/production" },
  ],
};

const MOCK_ARTIFACTS: Record<string, ReleaseArtifact[]> = {
  "2.14.0": [
    { id: "art-1", release: "2.14.0", kind: "sourcemap", name: "main.abc123.js.map", debugId: "7f1c2a90-1111-4a2b-8c3d-aabbccddeeff", sizeBytes: 1_842_304, uploadedAt: "2026-11-17T06:05:00Z", contentEncoding: "gzip" },
    { id: "art-2", release: "2.14.0", kind: "sourcemap", name: "vendor.def456.js.map", debugId: null, sizeBytes: 3_201_118, uploadedAt: "2026-11-17T06:05:02Z", contentEncoding: "gzip" },
  ],
  "2.13.2": [
    { id: "art-3", release: "2.13.2", kind: "sourcemap", name: "main.7a1b2c.js.map", debugId: "2c8d4e10-2222-4b3c-9d4e-bbccddeeff00", sizeBytes: 1_799_820, uploadedAt: "2026-11-12T06:04:00Z", contentEncoding: "gzip" },
    { id: "art-4", release: "2.13.2", kind: "sourcemap", name: "vendor.9d8e7f.js.map", debugId: null, sizeBytes: 3_150_002, uploadedAt: "2026-11-12T06:04:03Z", contentEncoding: "gzip" },
  ],
  "3.4.1": [
    { id: "art-5", release: "3.4.1", kind: "sourcemap", name: "app.4f5e6d.js.map", debugId: "9a0b1c20-3333-4c4d-ae5f-ccddeeff0011", sizeBytes: 2_410_559, uploadedAt: "2026-11-15T09:34:00Z", contentEncoding: "gzip" },
    { id: "art-6", release: "3.4.1", kind: "sourcemap", name: "runtime.1a2b3c.js.map", debugId: null, sizeBytes: 184_221, uploadedAt: "2026-11-15T09:34:01Z", contentEncoding: "gzip" },
  ],
};

const MOCK_EVENTS: ErrorEvent[] = [
  {
    eventId: "mock-event-1",
    timestamp: "2026-11-18T12:59:03Z",
    level: "error",
    exceptionType: "NullPointerException",
    exceptionMessage: 'Cannot invoke "Cart.getItems()" because "cart" is null',
    handled: false,
    frames: [
      { module: "com.tdid.checkout.CartService", function: "total", filename: "CartService.java", lineno: 88, colno: 0, inApp: true },
      { module: "com.tdid.checkout.CheckoutController", function: "submit", filename: "CheckoutController.java", lineno: 42, colno: 0, inApp: true },
      { module: "org.springframework.web", function: "invoke", filename: "Framework.java", lineno: 101, colno: 0, inApp: false },
    ],
    exceptionChain: null,
    symbolicated: true,
    traceId: "4bf92f3577b34da6a3ce929d0e0e4736",
    spanId: "00f067aa0ba902b7",
    transaction: "POST /checkout/submit",
    release: "2.14.0",
    host: "tfo-worker-1",
    k8sNamespace: "checkout",
    k8sPod: "checkout-api-7d9f-abc",
    sdkName: "otlp",
    tags: { environment: "production", "http.method": "POST" },
    breadcrumbs: null,
  },
];

/**
 * Demo events keyed by issue id, so viewing an issue shows an event consistent
 * with it (language, release, transaction). Falls back to MOCK_EVENTS.
 */
const MOCK_EVENTS_BY_ISSUE: Record<string, ErrorEvent[]> = {
  "mock-issue-1": MOCK_EVENTS,
  "mock-issue-2": [
    {
      eventId: "mock-event-2",
      timestamp: "2026-11-18T11:40:00Z",
      level: "warning",
      exceptionType: "TimeoutError",
      exceptionMessage: "upstream request timed out after 30000ms",
      handled: true,
      frames: [
        { module: "", function: "forward", filename: "/app/gateway/proxy.js", lineno: 212, colno: 17, inApp: true },
        { module: "", function: "handleRequest", filename: "/app/gateway/server.js", lineno: 88, colno: 9, inApp: true },
        { module: "", function: "emit", filename: "node:events", lineno: 517, colno: 28, inApp: false },
      ],
      exceptionChain: null,
      symbolicated: false,
      traceId: "a1b2c3d4e5f60718293a4b5c6d7e8f90",
      spanId: "1a2b3c4d5e6f7081",
      transaction: "GET /api/orders",
      release: "1.9.3",
      host: "tfo-gateway-2",
      k8sNamespace: "gateway",
      k8sPod: "tdid-gateway-5c88-xyz",
      sdkName: "otlp",
      tags: { environment: "production", upstream: "orders-api" },
      breadcrumbs: null,
    },
  ],
  "mock-issue-3": [
    {
      eventId: "mock-event-3",
      timestamp: "2026-11-18T12:55:00Z",
      level: "fatal",
      exceptionType: "DatabaseError",
      exceptionMessage: 'deadlock detected on relation "orders"',
      handled: false,
      frames: [
        { module: "com.tdid.checkout.OrderRepository", function: "save", filename: "OrderRepository.java", lineno: 134, colno: 0, inApp: true },
        { module: "org.hibernate.engine", function: "flush", filename: "Hibernate.java", lineno: 77, colno: 0, inApp: false },
      ],
      exceptionChain: null,
      symbolicated: true,
      traceId: "deadbeef00112233445566778899aabb",
      spanId: "2b3c4d5e6f708192",
      transaction: "POST /checkout/submit",
      release: "2.14.0",
      host: "tfo-worker-1",
      k8sNamespace: "checkout",
      k8sPod: "checkout-api-7d9f-abc",
      sdkName: "otlp",
      tags: { environment: "production", "db.system": "postgresql" },
      breadcrumbs: null,
    },
  ],
  "mock-issue-5": [
    {
      eventId: "mock-event-5",
      timestamp: "2026-11-18T12:30:00Z",
      level: "error",
      exceptionType: "TypeError",
      exceptionMessage: "Cannot read properties of undefined (reading 'map')",
      handled: false,
      frames: [
        { module: "", function: "renderCartItems", filename: "src/components/cart.tsx", lineno: 54, colno: 21, inApp: true },
        { module: "", function: "CartPage", filename: "src/pages/cart.tsx", lineno: 18, colno: 5, inApp: true },
        { module: "", function: "renderWithHooks", filename: "node_modules/react-dom/cjs/react-dom.js", lineno: 15012, colno: 18, inApp: false },
      ],
      exceptionChain: null,
      symbolicated: true,
      traceId: "0011223344556677889900aabbccddee",
      spanId: "3c4d5e6f70819203",
      transaction: "/cart",
      release: "3.4.1",
      host: "browser",
      k8sNamespace: "",
      k8sPod: "",
      sdkName: "otlp-web",
      tags: { environment: "production", "browser.name": "Chrome" },
      breadcrumbs: null,
    },
  ],
};

const MOCK_ACTIVITY: IssueActivity[] = [
  { id: "a1", type: "state_change", actorId: null, data: { to: "unresolved" }, createdAt: "2026-11-17T08:12:44Z" },
];

/** Demo activity trail keyed by issue id; falls back to MOCK_ACTIVITY. */
const MOCK_ACTIVITY_BY_ISSUE: Record<string, IssueActivity[]> = {
  "mock-issue-1": [
    { id: "a1", type: "state_change", actorId: null, data: { to: "unresolved" }, createdAt: "2026-11-17T08:12:44Z" },
    { id: "a2", type: "substatus_change", actorId: null, data: { to: "escalating" }, createdAt: "2026-11-18T09:00:00Z" },
  ],
  "mock-issue-2": [
    { id: "a3", type: "regressed", actorId: null, data: { release: "1.9.3" }, createdAt: "2026-11-18T11:40:00Z" },
  ],
  "mock-issue-6": [
    { id: "a4", type: "state_change", actorId: null, data: { to: "resolved" }, createdAt: "2026-11-14T22:15:00Z" },
  ],
};

// ==================== CLIENT ====================

export const errorTrackingApi = {
  async listIssues(params: ListIssuesParams = {}): Promise<IssueListResult> {
    if (config.useMock) {
      let data = [...MOCK_ISSUES];
      if (params.state) data = data.filter((i) => i.state === params.state);
      if (params.level) data = data.filter((i) => i.level === params.level);
      if (params.q) {
        const q = params.q.toLowerCase();
        data = data.filter(
          (i) => i.title.toLowerCase().includes(q) || i.shortId.toLowerCase().includes(q),
        );
      }
      return { data, nextCursor: null };
    }
    const res: any = await collectorClient.get(ERROR_TRACKING_ENDPOINTS.LIST_ISSUES, { params });
    const body = res?.data ?? res;
    return {
      data: (body?.data ?? []).map(normalizeIssue),
      nextCursor: body?.next_cursor ?? body?.nextCursor ?? null,
    };
  },

  async getIssue(id: string): Promise<ErrorIssue | null> {
    if (config.useMock) return MOCK_ISSUES.find((i) => i.id === id) ?? MOCK_ISSUES[0] ?? null;
    const res: any = await collectorClient.get(ERROR_TRACKING_ENDPOINTS.GET_ISSUE(id));
    const body = res?.data ?? res;
    return body ? normalizeIssue(body?.data ?? body) : null;
  },

  async getIssueEvents(id: string, params: { cursor?: string | null } = {}): Promise<ErrorEvent[]> {
    if (config.useMock) return MOCK_EVENTS_BY_ISSUE[id] ?? MOCK_EVENTS;
    const res: any = await collectorClient.get(ERROR_TRACKING_ENDPOINTS.ISSUE_EVENTS(id), { params });
    const body = res?.data ?? res;
    return (body?.data ?? body ?? []).map(normalizeEvent);
  },

  async getIssueEvent(id: string, eventId: string): Promise<ErrorEvent | null> {
    if (config.useMock) {
      const events = MOCK_EVENTS_BY_ISSUE[id] ?? MOCK_EVENTS;
      return events.find((e) => e.eventId === eventId) ?? events[0] ?? null;
    }
    const res: any = await collectorClient.get(ERROR_TRACKING_ENDPOINTS.ISSUE_EVENT(id, eventId));
    const body = res?.data ?? res;
    return body ? normalizeEvent(body?.data ?? body) : null;
  },

  async getIssueActivity(id: string): Promise<IssueActivity[]> {
    if (config.useMock) return MOCK_ACTIVITY_BY_ISSUE[id] ?? MOCK_ACTIVITY;
    const res: any = await collectorClient.get(ERROR_TRACKING_ENDPOINTS.ISSUE_ACTIVITY(id));
    const body = res?.data ?? res;
    return (body?.data ?? body ?? []).map(normalizeActivity);
  },

  async patchIssue(id: string, body: PatchIssueBody): Promise<void> {
    if (config.useMock) return;
    await collectorClient.patch(ERROR_TRACKING_ENDPOINTS.PATCH_ISSUE(id), body);
  },

  // ── Phase 4: AI root-cause summary ─────────────────────────────────────────
  async getIssueAiSummary(id: string): Promise<IssueAiSummary> {
    if (config.useMock) {
      const iss = MOCK_ISSUES.find((i) => i.id === id) ?? MOCK_ISSUES[0];
      return {
        summary:
          `Likely root cause: a null \`cart\` reaches ${iss?.culprit ?? "the hot path"}. ` +
          `The surge aligns with release ${iss?.firstRelease ?? "the latest deploy"} and is concentrated in the checkout flow. ` +
          `Suggested fix: guard the null case and add a regression test on the cart-total path.`,
        generatedAt: "2026-11-18T13:05:00Z",
        cached: true,
      };
    }
    const res: any = await collectorClient.get(ERROR_TRACKING_ENDPOINTS.ISSUE_AI_SUMMARY(id));
    const body = res?.data ?? res;
    return normalizeAiSummary(body?.data ?? body ?? {});
  },

  async regenerateIssueAiSummary(id: string): Promise<IssueAiSummary> {
    if (config.useMock) {
      const base = await this.getIssueAiSummary(id);
      return { ...base, cached: false, generatedAt: new Date().toISOString() };
    }
    const res: any = await collectorClient.post(ERROR_TRACKING_ENDPOINTS.ISSUE_AI_SUMMARY(id), {});
    const body = res?.data ?? res;
    return normalizeAiSummary(body?.data ?? body ?? {});
  },

  async mergeIssues(targetId: string, sourceIds: string[]): Promise<void> {
    if (config.useMock) return;
    await collectorClient.post(ERROR_TRACKING_ENDPOINTS.MERGE_ISSUES, { targetId, sourceIds });
  },

  // ── Phase 2: Releases ──────────────────────────────────────────────────────
  async listReleases(params: ListReleasesParams = {}): Promise<ReleaseListResult> {
    if (config.useMock) {
      let data = [...MOCK_RELEASES];
      if (params.project) data = data.filter((r) => r.project.service === params.project);
      return { data, nextCursor: null };
    }
    const res: any = await collectorClient.get(ERROR_TRACKING_ENDPOINTS.LIST_RELEASES, { params });
    const body = res?.data ?? res;
    return {
      data: (body?.data ?? []).map(normalizeRelease),
      nextCursor: body?.next_cursor ?? body?.nextCursor ?? null,
    };
  },

  async getRelease(version: string): Promise<ErrorRelease | null> {
    if (config.useMock) return MOCK_RELEASES.find((r) => r.version === version) ?? null;
    const res: any = await collectorClient.get(ERROR_TRACKING_ENDPOINTS.GET_RELEASE(version));
    const body = res?.data ?? res;
    return body ? normalizeRelease(body?.data ?? body) : null;
  },

  async listArtifacts(version: string): Promise<ReleaseArtifact[]> {
    if (config.useMock) return MOCK_ARTIFACTS[version] ?? [];
    const res: any = await collectorClient.get(ERROR_TRACKING_ENDPOINTS.RELEASE_ARTIFACTS(version));
    const body = res?.data ?? res;
    return (body?.data ?? body ?? []).map(normalizeArtifact);
  },

  async uploadArtifact(version: string, body: UploadArtifactBody): Promise<ReleaseArtifact> {
    if (config.useMock) {
      return {
        id: `art-${Date.now()}`,
        release: version,
        kind: body.kind,
        name: body.name,
        debugId: body.debugId ?? null,
        // base64 → byte length (drop padding) for a realistic size in demo mode.
        sizeBytes: Math.floor((body.content.length * 3) / 4),
        uploadedAt: new Date().toISOString(),
        contentEncoding: "gzip",
      };
    }
    const res: any = await collectorClient.post(
      ERROR_TRACKING_ENDPOINTS.RELEASE_ARTIFACTS(version),
      body,
    );
    const resBody = res?.data ?? res;
    return normalizeArtifact(resBody?.data ?? resBody ?? {});
  },

  // ── Phase 2: Sentry integration ────────────────────────────────────────────
  async getSentryIntegration(): Promise<SentryIntegration> {
    if (config.useMock) return { ...MOCK_INTEGRATION };
    const res: any = await collectorClient.get(ERROR_TRACKING_ENDPOINTS.SENTRY_INTEGRATION);
    const body = res?.data ?? res;
    return normalizeIntegration(body?.data ?? body ?? {});
  },

  async updateSentryIntegration(
    body: UpdateSentryIntegrationBody,
  ): Promise<SentryIntegration> {
    if (config.useMock) {
      return {
        ...MOCK_INTEGRATION,
        enabled: body.enabled ?? MOCK_INTEGRATION.enabled,
        sentryOrgSlug: body.sentryOrgSlug ?? MOCK_INTEGRATION.sentryOrgSlug,
        sentryBaseUrl: body.sentryBaseUrl ?? MOCK_INTEGRATION.sentryBaseUrl,
        projectMap: body.projectMap ?? MOCK_INTEGRATION.projectMap,
        hasSecret: body.webhookSecret ? true : MOCK_INTEGRATION.hasSecret,
      };
    }
    const res: any = await collectorClient.put(ERROR_TRACKING_ENDPOINTS.SENTRY_INTEGRATION, body);
    const resBody = res?.data ?? res;
    return normalizeIntegration(resBody?.data ?? resBody ?? {});
  },
};
