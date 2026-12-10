/**
 * Deployment Tracking API client — Operations → Deployments (Phase 1).
 *
 * Read over `/api/v2/deployments*` (JWT, tenant-scoped). Deployment STATE lives
 * in PostgreSQL; the status timeline + markers come from ClickHouse — the
 * backend serves both. Tolerant of the platform `{ data, meta }` envelope.
 *
 * Brand: TFO = Telemetri Data (TDID) only — mock data uses TDID services.
 */
import { collectorClient } from "./collector";
import { config } from "@/config";

// ==================== ENDPOINTS ====================

export const DEPLOYMENT_ENDPOINTS = {
  LIST: "/api/v2/deployments",
  GET: (id: string) => `/api/v2/deployments/${encodeURIComponent(id)}`,
  TIMELINE: (id: string) =>
    `/api/v2/deployments/${encodeURIComponent(id)}/timeline`,
  MARKERS: "/api/v2/deployments/markers",
} as const;

// ==================== TYPES ====================

export type DeploymentStatus =
  | "queued"
  | "running"
  | "success"
  | "failed"
  | "rolled_back";

export type DeploymentProvider =
  | "github"
  | "gitlab"
  | "bitbucket"
  | "jenkins"
  | "aws"
  | "azure"
  | "argocd"
  | "cli";

export interface Deployment {
  id: string;
  projectId: string;
  provider: DeploymentProvider;
  externalId: string;
  service: string;
  version: string;
  environment: string;
  status: DeploymentStatus;
  commitSha: string | null;
  commitRef: string | null;
  actorHash: string | null;
  url: string | null;
  startedAt: string | null;
  finishedAt: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface DeploymentTimelineEntry {
  status: DeploymentStatus;
  provider: DeploymentProvider;
  service: string;
  version: string;
  environment: string;
  commitSha: string;
  commitRef: string;
  url: string;
  eventTime: string;
  startedAt: string;
  finishedAt: string | null;
  durationMs: number;
}

export interface DeploymentMarker {
  deploymentId: string;
  service: string;
  version: string;
  environment: string;
  status: DeploymentStatus;
  atMs: number;
}

export interface ListDeploymentsParams {
  service?: string | null;
  environment?: string | null;
  provider?: DeploymentProvider | null;
  status?: DeploymentStatus | null;
  limit?: number;
  offset?: number;
}

export interface DeploymentListResult {
  data: Deployment[];
  total: number;
}

// ==================== MOCK (TDID only) ====================

const iso = (d: string) => new Date(d).toISOString();

const HEADLINE_DEPLOYMENTS: Deployment[] = [
  {
    id: "mock-dep-1",
    projectId: "tdid",
    provider: "github",
    externalId: "gh-run-5521",
    service: "checkout",
    version: "2.6.0",
    environment: "production",
    status: "success",
    commitSha: "a1b2c3d4",
    commitRef: "main",
    actorHash: null,
    url: "https://ci.example/run/5521",
    startedAt: iso("2026-11-21T09:58:00Z"),
    finishedAt: iso("2026-11-21T10:03:10Z"),
    metadata: {},
    createdAt: iso("2026-11-21T09:58:00Z"),
    updatedAt: iso("2026-11-21T10:03:10Z"),
  },
  {
    id: "mock-dep-2",
    projectId: "tdid",
    provider: "gitlab",
    externalId: "gl-pipe-8841",
    service: "api-gateway",
    version: "2.6.0",
    environment: "production",
    status: "running",
    commitSha: "e5f6a7b8",
    commitRef: "main",
    actorHash: null,
    url: "https://ci.example/pipe/8841",
    startedAt: iso("2026-11-21T10:10:00Z"),
    finishedAt: null,
    metadata: {},
    createdAt: iso("2026-11-21T10:10:00Z"),
    updatedAt: iso("2026-11-21T10:10:00Z"),
  },
  {
    id: "mock-dep-3",
    provider: "argocd",
    projectId: "tdid",
    externalId: "web@rev-77",
    service: "web",
    version: "3.1.4",
    environment: "staging",
    status: "rolled_back",
    commitSha: "cc11dd22",
    commitRef: "release/3.1",
    actorHash: null,
    url: "https://argocd.example/applications/web",
    startedAt: iso("2026-11-20T18:40:00Z"),
    finishedAt: iso("2026-11-20T18:52:00Z"),
    metadata: {},
    createdAt: iso("2026-11-20T18:40:00Z"),
    updatedAt: iso("2026-11-20T18:52:00Z"),
  },
  {
    id: "mock-dep-4",
    provider: "jenkins",
    projectId: "tdid",
    externalId: "job-worker-2290",
    service: "worker",
    version: "1.9.0",
    environment: "production",
    status: "failed",
    commitSha: "99aa88bb",
    commitRef: "main",
    actorHash: null,
    url: "https://jenkins.example/job/worker/2290",
    startedAt: iso("2026-11-21T07:20:00Z"),
    finishedAt: iso("2026-11-21T07:24:30Z"),
    metadata: {},
    createdAt: iso("2026-11-21T07:20:00Z"),
    updatedAt: iso("2026-11-21T07:24:30Z"),
  },
];

/**
 * Deterministic deployment history (~60 rows) across a 14-day window so the
 * Timeline (deploys-per-day) and Environments (per-env) charts read like real
 * CI activity — no Math.random, stable snapshots. TDID services only.
 */
function generateMockDeployments(): Deployment[] {
  const SERVICES = [
    "checkout", "api-gateway", "web", "worker", "search", "orders",
    "payments", "notifications", "auth", "billing", "ingestion", "frontend",
  ];
  const ENVS = ["production", "staging", "development"];
  const PROVIDERS: DeploymentProvider[] = ["github", "gitlab", "argocd", "jenkins", "bitbucket", "aws"];
  const REFS = ["main", "release/3.1", "release/2.6", "hotfix/payments", "develop"];
  // Most deploys succeed; a minority run/queue; a few fail or roll back.
  const STATUS_CYCLE: DeploymentStatus[] = [
    "success", "success", "success", "success", "success", "success",
    "failed", "success", "success", "rolled_back", "success", "queued",
  ];
  // Deploys per day over the last 14 days (busier mid-week, quieter weekends).
  const PER_DAY = [5, 4, 6, 5, 7, 3, 2, 5, 6, 4, 7, 5, 3, 4];
  const base = new Date("2026-11-26T11:00:00Z").getTime();
  const DAY = 86_400_000;
  const out: Deployment[] = [];
  let n = 0;
  for (let d = 0; d < PER_DAY.length; d++) {
    const daysAgo = PER_DAY.length - 1 - d;
    for (let k = 0; k < PER_DAY[d]; k++) {
      const svc = SERVICES[n % SERVICES.length];
      // Prod-weighted env mix (indices 0,0,0,1,1,2 → ~50% prod, 33% staging, 17% dev).
      const env = ENVS[[0, 0, 0, 1, 1, 2][n % 6]];
      const provider = PROVIDERS[n % PROVIDERS.length];
      // Newest day: a couple still running; otherwise the cycle status.
      let status = STATUS_CYCLE[n % STATUS_CYCLE.length];
      if (daysAgo === 0 && k < 2) status = "running";
      const major = 2 + ((n >> 3) % 2);
      const minor = (n % 9) + 1;
      const patch = (n * 3) % 20;
      const version = `${major}.${minor}.${patch}`;
      const startMs = base - daysAgo * DAY - (((n * 37 + 11) % 600)) * 60_000;
      const durMs = (90 + ((n * 23) % 540)) * 1000;
      const terminal = status !== "running" && status !== "queued";
      const sha = (0x9e3779b9 * (n + 1)).toString(16).slice(-8);
      out.push({
        id: `mock-dep-g-${n + 1}`,
        projectId: "tdid",
        provider,
        externalId: `${provider}-run-${4200 + n}`,
        service: svc,
        version,
        environment: env,
        status,
        commitSha: sha,
        commitRef: REFS[n % REFS.length],
        actorHash: null,
        url: `https://ci.telemetryflow.id/${provider}/${svc}/${4200 + n}`,
        startedAt: iso(new Date(startMs).toISOString()),
        finishedAt: terminal ? iso(new Date(startMs + durMs).toISOString()) : null,
        metadata: {},
        createdAt: iso(new Date(startMs).toISOString()),
        updatedAt: iso(new Date(startMs + (terminal ? durMs : 0)).toISOString()),
      });
      n += 1;
    }
  }
  return out;
}

const MOCK_DEPLOYMENTS: Deployment[] = [
  ...HEADLINE_DEPLOYMENTS,
  ...generateMockDeployments(),
];

const MOCK_TIMELINE: Record<string, DeploymentTimelineEntry[]> = {
  "mock-dep-1": [
    {
      status: "running",
      provider: "github",
      service: "checkout",
      version: "2.6.0",
      environment: "production",
      commitSha: "a1b2c3d4",
      commitRef: "main",
      url: "https://ci.example/run/5521",
      eventTime: iso("2026-11-21T09:58:00Z"),
      startedAt: iso("2026-11-21T09:58:00Z"),
      finishedAt: null,
      durationMs: 0,
    },
    {
      status: "success",
      provider: "github",
      service: "checkout",
      version: "2.6.0",
      environment: "production",
      commitSha: "a1b2c3d4",
      commitRef: "main",
      url: "https://ci.example/run/5521",
      eventTime: iso("2026-11-21T10:03:10Z"),
      startedAt: iso("2026-11-21T09:58:00Z"),
      finishedAt: iso("2026-11-21T10:03:10Z"),
      durationMs: 310_000,
    },
  ],
};

// ==================== CLIENT ====================

function unwrap<T>(res: unknown): T {
  const body = (res as { data?: unknown })?.data ?? res;
  return (body as { data?: T })?.data ?? (body as T);
}

export const deploymentTrackingApi = {
  async listDeployments(
    params: ListDeploymentsParams = {},
  ): Promise<DeploymentListResult> {
    if (config.useMock) {
      let data = [...MOCK_DEPLOYMENTS];
      if (params.service)
        data = data.filter((d) => d.service === params.service);
      if (params.environment)
        data = data.filter((d) => d.environment === params.environment);
      if (params.provider)
        data = data.filter((d) => d.provider === params.provider);
      if (params.status) data = data.filter((d) => d.status === params.status);
      return { data, total: data.length };
    }
    const res: unknown = await collectorClient.get(DEPLOYMENT_ENDPOINTS.LIST, {
      params,
    });
    const body = (res as { data?: unknown })?.data ?? res;
    const items = ((body as { data?: Deployment[] })?.data ?? []) as Deployment[];
    const total =
      (body as { meta?: { total?: number } })?.meta?.total ?? items.length;
    return { data: items, total };
  },

  async getDeployment(id: string): Promise<Deployment | null> {
    if (config.useMock)
      return MOCK_DEPLOYMENTS.find((d) => d.id === id) ?? MOCK_DEPLOYMENTS[0] ?? null;
    const res: unknown = await collectorClient.get(DEPLOYMENT_ENDPOINTS.GET(id));
    return unwrap<Deployment | null>(res) ?? null;
  },

  async getTimeline(id: string): Promise<DeploymentTimelineEntry[]> {
    if (config.useMock) return MOCK_TIMELINE[id] ?? [];
    const res: unknown = await collectorClient.get(
      DEPLOYMENT_ENDPOINTS.TIMELINE(id),
    );
    return unwrap<DeploymentTimelineEntry[]>(res) ?? [];
  },

  async getMarkers(params: {
    from: string;
    to: string;
    service?: string;
    environment?: string;
    limit?: number;
  }): Promise<DeploymentMarker[]> {
    if (config.useMock)
      return MOCK_DEPLOYMENTS.filter((d) => d.finishedAt || d.startedAt).map(
        (d) => ({
          deploymentId: d.id,
          service: d.service,
          version: d.version,
          environment: d.environment,
          status: d.status,
          atMs: new Date(d.finishedAt ?? d.startedAt ?? d.createdAt).getTime(),
        }),
      );
    const res: unknown = await collectorClient.get(
      DEPLOYMENT_ENDPOINTS.MARKERS,
      { params },
    );
    return unwrap<DeploymentMarker[]>(res) ?? [];
  },
};
