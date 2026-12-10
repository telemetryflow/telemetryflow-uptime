/**
 * AI Observability — Monitors (findings) + Agent Registry API client (Wave 7).
 *
 * Endpoint constants + typed client + a `config.useMock` branch returning
 * realistic data so the AI Monitors + Agent Registry pages render end-to-end
 * before the backend `/api/v2/ai-obs` surface has live data.
 *
 * Backend contract (envelope `{ success, data, meta? }`):
 *  - GET   /api/v2/ai-obs/monitors/findings?from&to        → AiObsFindingsResult  (ai-obs:read)
 *  - GET   /api/v2/ai-obs/agents?status&agentKind&source&search&limit&offset
 *                                                           → RegisteredAgent[]   (ai-obs:read)
 *  - GET   /api/v2/ai-obs/agents/:id                        → RegisteredAgent     (ai-obs:read)
 *  - POST  /api/v2/ai-obs/agents                            → RegisteredAgent     (ai-obs:write)
 *  - PATCH /api/v2/ai-obs/agents/:id                        → RegisteredAgent     (ai-obs:write)
 *  - PATCH /api/v2/ai-obs/agents/:id/deactivate            → RegisteredAgent     (ai-obs:write)
 *
 * `from`/`to` are ISO-8601 strings (backend validates with @IsDateString).
 */
import { collectorClient } from "./collector";
import { config } from "@/config";

// ── Endpoints ────────────────────────────────────────────────────────────────
export const AI_OBS_MONITORS_ENDPOINTS = {
  FINDINGS: "/api/v2/ai-obs/monitors/findings",
  AGENTS: "/api/v2/ai-obs/agents",
  AGENT: (id: string) => `/api/v2/ai-obs/agents/${id}`,
  AGENT_DEACTIVATE: (id: string) => `/api/v2/ai-obs/agents/${id}/deactivate`,
} as const;

// ── Types (mirror the backend contracts) ───────────────────────────────────────
export type FindingSeverity = "critical" | "warning" | "info";

export interface AiObsFinding {
  id: string;
  title: string;
  severity: FindingSeverity;
  metric: "cost" | "latency";
  modelId: string;
  currentMean: number;
  priorMean: number;
  pctChange: number;
  zScore: number;
  detectedAt: number;
}

export interface AiObsFindingCounts {
  total: number;
  critical: number;
  warning: number;
  info: number;
}

export interface AiObsFindingsResult {
  findings: AiObsFinding[];
  counts: AiObsFindingCounts;
  windowFrom: number;
  windowTo: number;
}

export interface RegisteredAgent {
  id: string;
  organizationId: string;
  workspaceId: string | null;
  name: string;
  slug: string;
  description: string | null;
  agentKind: string;
  owner: string | null;
  source: string;
  status: string;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface ListAgentsFilter {
  status?: string;
  agentKind?: string;
  source?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface FindingsWindow {
  from: number;
  to: number;
}

export interface CreateAgentPayload {
  name: string;
  slug?: string;
  description?: string;
  agentKind?: string;
  owner?: string;
  source?: string;
  status?: string;
  metadata?: Record<string, unknown>;
}

export type UpdateAgentPayload = Partial<CreateAgentPayload>;

// ── Query-string helpers ────────────────────────────────────────────────────────
function windowParams(w: FindingsWindow): string {
  const params = new URLSearchParams();
  params.append("from", new Date(w.from).toISOString());
  params.append("to", new Date(w.to).toISOString());
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

function agentParams(f: ListAgentsFilter): string {
  const params = new URLSearchParams();
  if (f.status) params.append("status", f.status);
  if (f.agentKind) params.append("agentKind", f.agentKind);
  if (f.source) params.append("source", f.source);
  if (f.search) params.append("search", f.search);
  if (f.limit) params.append("limit", String(f.limit));
  if (f.offset) params.append("offset", String(f.offset));
  const qs = params.toString();
  return qs ? `?${qs}` : "";
}

// ── Mock data (brand-neutral) ────────────────────────────────────────────────────
function mockFindings(w: FindingsWindow): AiObsFindingsResult {
  const detectedAt = w.to;
  const findings: AiObsFinding[] = [
    {
      id: "gpt-4o:cost",
      title: "Cost increase on gpt-4o",
      severity: "critical",
      metric: "cost",
      modelId: "gpt-4o",
      currentMean: 0.0182,
      priorMean: 0.0071,
      pctChange: 156.3,
      zScore: 3.4,
      detectedAt,
    },
    {
      id: "claude-sonnet-4-5:latency",
      title: "Latency increase on claude-sonnet-4-5",
      severity: "warning",
      metric: "latency",
      modelId: "claude-sonnet-4-5",
      currentMean: 2140,
      priorMean: 1320,
      pctChange: 62.1,
      zScore: 2.3,
      detectedAt,
    },
    {
      id: "gpt-4o-mini:cost",
      title: "Cost increase on gpt-4o-mini",
      severity: "info",
      metric: "cost",
      modelId: "gpt-4o-mini",
      currentMean: 0.0011,
      priorMean: 0.0008,
      pctChange: 37.5,
      zScore: 1.6,
      detectedAt,
    },
  ];
  return {
    findings,
    counts: {
      total: findings.length,
      critical: findings.filter((f) => f.severity === "critical").length,
      warning: findings.filter((f) => f.severity === "warning").length,
      info: findings.filter((f) => f.severity === "info").length,
    },
    windowFrom: w.from,
    windowTo: w.to,
  };
}

function mockAgents(): RegisteredAgent[] {
  const now = new Date().toISOString();
  return [
    // Mirrors the backend demo seed (seed-ai-obs-demo.ts): the three registered
    // agents are support-assistant (first-party), and the two built-ins
    // ask-tfo-assistant + llm-playground that map to real span emitters.
    {
      id: "00000000-0000-0000-0000-000000000001",
      organizationId: "demo",
      workspaceId: null,
      name: "Support Assistant",
      slug: "support-assistant",
      description: "Demo first-party AI agent that answers product support questions.",
      agentKind: "agent",
      owner: "Platform Team",
      source: "first_party",
      status: "active",
      metadata: { demo: true },
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "00000000-0000-0000-0000-000000000002",
      organizationId: "demo",
      workspaceId: null,
      name: "Ask TFO-Assistant",
      slug: "ask-tfo-assistant",
      description:
        "Built-in first-party assistant. Trends are sourced from real Ask-TFO-Assistant chat activity.",
      agentKind: "assistant",
      owner: "Platform",
      source: "first_party",
      status: "active",
      metadata: { builtIn: true },
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "00000000-0000-0000-0000-000000000003",
      organizationId: "demo",
      workspaceId: null,
      name: "LLM Playground",
      slug: "llm-playground",
      description:
        "Built-in Playground runner. Trends are sourced from real Playground model-comparison runs.",
      agentKind: "agent",
      owner: "Platform",
      source: "first_party",
      status: "active",
      metadata: { builtIn: true },
      createdAt: now,
      updatedAt: now,
    },
  ];
}

async function safeGet<T>(url: string, fallback: T): Promise<T> {
  try {
    const resp = await collectorClient.get<T>(url);
    return (resp?.data ?? fallback) as T;
  } catch {
    return fallback;
  }
}

// ── Client ─────────────────────────────────────────────────────────────────────
export const aiObsMonitorsApi = {
  async getFindings(w: FindingsWindow): Promise<AiObsFindingsResult> {
    if (config.useMock) return mockFindings(w);
    return safeGet<AiObsFindingsResult>(
      `${AI_OBS_MONITORS_ENDPOINTS.FINDINGS}${windowParams(w)}`,
      {
        findings: [],
        counts: { total: 0, critical: 0, warning: 0, info: 0 },
        windowFrom: w.from,
        windowTo: w.to,
      },
    );
  },

  async listAgents(f: ListAgentsFilter = {}): Promise<RegisteredAgent[]> {
    if (config.useMock) return mockAgents();
    const data = await safeGet<RegisteredAgent[]>(
      `${AI_OBS_MONITORS_ENDPOINTS.AGENTS}${agentParams(f)}`,
      [],
    );
    return Array.isArray(data) ? data : [];
  },

  async getAgent(id: string): Promise<RegisteredAgent | null> {
    if (config.useMock) return mockAgents().find((a) => a.id === id) ?? null;
    return safeGet<RegisteredAgent | null>(
      AI_OBS_MONITORS_ENDPOINTS.AGENT(id),
      null,
    );
  },

  async createAgent(payload: CreateAgentPayload): Promise<RegisteredAgent | null> {
    if (config.useMock) {
      const now = new Date().toISOString();
      return {
        id: "mock-created",
        organizationId: "demo",
        workspaceId: null,
        name: payload.name,
        slug: payload.slug ?? payload.name.toLowerCase().replace(/\s+/g, "-"),
        description: payload.description ?? null,
        agentKind: payload.agentKind ?? "agent",
        owner: payload.owner ?? null,
        source: payload.source ?? "first_party",
        status: payload.status ?? "active",
        metadata: payload.metadata ?? {},
        createdAt: now,
        updatedAt: now,
      };
    }
    const resp = await collectorClient.post<RegisteredAgent>(
      AI_OBS_MONITORS_ENDPOINTS.AGENTS,
      payload,
    );
    return resp?.data ?? null;
  },

  async updateAgent(
    id: string,
    payload: UpdateAgentPayload,
  ): Promise<RegisteredAgent | null> {
    if (config.useMock) return mockAgents().find((a) => a.id === id) ?? null;
    const resp = await collectorClient.patch<RegisteredAgent>(
      AI_OBS_MONITORS_ENDPOINTS.AGENT(id),
      payload,
    );
    return resp?.data ?? null;
  },

  async deactivateAgent(id: string): Promise<RegisteredAgent | null> {
    if (config.useMock) return mockAgents().find((a) => a.id === id) ?? null;
    const resp = await collectorClient.patch<RegisteredAgent>(
      AI_OBS_MONITORS_ENDPOINTS.AGENT_DEACTIVATE(id),
    );
    return resp?.data ?? null;
  },
};
