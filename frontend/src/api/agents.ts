/**
 * Agents API client
 * TASK-02: Frontend API Client for Agent Module
 */

import { collectorClient } from "./collector";
import { config } from "@/config";
import { generateAgents } from "@/utils/telemetry";
import type {
  AgentInfo,
  AgentHostMetrics,
  AgentSystemInfo,
  AgentHostContext,
} from "@/types/agent";

// ==================== ENDPOINTS ====================

export const AGENT_ENDPOINTS = {
  BASE: "/api/v2/monitoring/agents",
  HEALTH: (id: string) => `/api/v2/monitoring/agents/${id}/health`,
  HEARTBEAT: (id: string) => `/api/v2/monitoring/agents/${id}/heartbeat`,
} as const;

// ==================== REQUEST TYPES ====================

export interface ListAgentsParams {
  page?: number;
  limit?: number;
  organizationId?: string;
  workspaceId?: string;
  type?: string;
  status?: string;
  name?: string;
  host?: string;
  provider?: string;
  region?: string;
  /** Only return agents seen within this many minutes (default: 1440 = 24h) */
  lastSeenWithinMinutes?: number;
}

export interface RegisterAgentRequest {
  name: string;
  type: string;
  host: string;
  organizationId: string;
  port?: number;
  version?: string;
  labels?: Record<string, string>;
  config?: Record<string, unknown>;
}

export interface UpdateAgentRequest {
  name?: string;
  type?: string;
  host?: string;
  port?: number;
  version?: string;
  labels?: Record<string, string>;
  config?: Record<string, unknown>;
}

export interface HeartbeatRequest {
  status?: string;
  responseTimeMs?: number;
  metrics?: AgentHostMetrics;
  systemInfo?: AgentSystemInfo;
}

export interface HealthQueryParams {
  limit?: number;
  from?: string;
  to?: string;
}

// ==================== RESPONSE TYPES ====================

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface AgentHealthCheck {
  id: string;
  agentId: string;
  status: string;
  responseTimeMs: number;
  errorMessage?: string;
  metrics?: AgentHostMetrics;
  checkedAt: string;
}

export interface AgentHealthHistory {
  agentId: string;
  checks: AgentHealthCheck[];
  uptimePercent: number;
  avgResponseTimeMs: number;
}

// Backend DTO to Frontend type mapper
interface BackendAgentDto {
  id: string;
  name: string;
  type: string;
  host: string;
  port?: number;
  status: string;
  version?: string;
  labels?: Record<string, string>;
  config?: Record<string, unknown>;
  lastHeartbeat?: string;
  organizationId: string;
  workspaceId?: string;
  tenantId?: string;
  latestMetrics?: AgentHostMetrics;
  systemInfo?: AgentSystemInfo;
  hostContext?: AgentHostContext;
  createdAt: string;
  updatedAt: string;
}

// Map backend status to frontend status
function mapStatus(
  backendStatus: string,
): "online" | "offline" | "warning" | "healthy" | "unhealthy" | "unknown" {
  const statusMap: Record<string, AgentInfo["status"]> = {
    HEALTHY: "online",
    UNHEALTHY: "offline",
    UNKNOWN: "unknown",
    OFFLINE: "offline",
    DEGRADED: "warning",
    WARNING: "warning",
    // Lowercase variants
    healthy: "online",
    unhealthy: "offline",
    unknown: "unknown",
    offline: "offline",
    degraded: "warning",
    warning: "warning",
    online: "online",
  };
  return statusMap[backendStatus] || "unknown";
}

// Transform backend DTO to frontend AgentInfo
function transformAgent(dto: BackendAgentDto): AgentInfo {
  return {
    id: dto.id,
    name: dto.name,
    version: dto.version || "0.0.0",
    status: mapStatus(dto.status),
    lastSeen: dto.lastHeartbeat
      ? new Date(dto.lastHeartbeat).getTime()
      : Date.now(),
    systemInfo: dto.systemInfo || {
      hostname: dto.host,
      os: "unknown",
      platform: "unknown",
      platformFamily: "unknown",
      platformVersion: "unknown",
      kernelVersion: "unknown",
      kernelArch: "unknown",
      virtualizationSystem: "unknown",
      virtualizationRole: "unknown",
      hostId: dto.id,
      uptime: 0,
      bootTime: 0,
      procs: 0,
    },
    metrics: dto.latestMetrics || {
      cpu: { usage: 0, cores: 0, threads: 0, model: "unknown", frequency: 0 },
      memory: { total: 0, used: 0, free: 0, available: 0, usedPercent: 0 },
      disk: [],
      network: [],
    },
    host: dto.hostContext,
    labels: dto.labels,
    config: dto.config,
  };
}

// ==================== API CLIENT ====================

export const agentsApi = {
  /**
   * List agents with optional filters and pagination
   */
  async listAgents(
    params: ListAgentsParams = {},
  ): Promise<PaginatedResponse<AgentInfo>> {
    if (config.useMock) {
      // Simulate API delay
      await new Promise((resolve) => setTimeout(resolve, 300));

      const mockAgents = generateAgents(15);
      let filtered = mockAgents;

      // Apply filters
      if (params.status) {
        filtered = filtered.filter((a) => a.status === params.status);
      }
      if (params.type) {
        filtered = filtered.filter((a) => a.labels?.type === params.type);
      }
      if (params.provider) {
        filtered = filtered.filter((a) => a.host?.provider === params.provider);
      }
      if (params.region) {
        filtered = filtered.filter((a) => a.host?.region === params.region);
      }
      if (params.name) {
        filtered = filtered.filter((a) =>
          a.name.toLowerCase().includes(params.name!.toLowerCase()),
        );
      }

      // Pagination
      const page = params.page || 1;
      const limit = params.limit || 20;
      const start = (page - 1) * limit;
      const end = start + limit;
      const paginated = filtered.slice(start, end);

      return {
        data: paginated,
        total: filtered.length,
        page,
        limit,
        totalPages: Math.ceil(filtered.length / limit),
      };
    }

    // Map frontend status to backend-compatible enum before sending
    const backendParams = { ...params };
    if (backendParams.status) {
      const reverseStatusMap: Record<string, string> = {
        online: "healthy",
        warning: "warning",
        healthy: "healthy",
        unhealthy: "unhealthy",
        offline: "offline",
        unknown: "unknown",
      };
      backendParams.status = reverseStatusMap[backendParams.status] || backendParams.status;
    }

    const rawResponse = await collectorClient.get<any>(
      AGENT_ENDPOINTS.BASE, { params: backendParams },
    );

    // Backend returns AgentListResponseDto: { agents: [...], total, page, limit, totalPages }
    // collectorClient.get() already unwraps Axios response.data, so rawResponse IS the body.
    // Handle both ApiResponse-wrapped and direct response shapes:
    const body = rawResponse.data ?? rawResponse;
    const agentList: BackendAgentDto[] = body.agents ?? body.data ?? [];

    return {
      data: agentList.map(transformAgent),
      total: body.total ?? 0,
      page: body.page ?? 1,
      limit: body.limit ?? 20,
      totalPages: body.totalPages ?? 1,
    };
  },

  /**
   * Get a single agent by ID
   */
  async getAgent(id: string): Promise<AgentInfo> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      const mockAgents = generateAgents(15);
      const agent = mockAgents.find((a) => a.id === id);
      if (!agent) {
        throw new Error(`Agent ${id} not found`);
      }
      return agent;
    }

    const rawResponse = await collectorClient.get<any>(
      `${AGENT_ENDPOINTS.BASE}/${id}`,
    );
    // Handle both ApiResponse-wrapped and direct response shapes
    const dto = rawResponse.data ?? rawResponse;
    return transformAgent(dto);
  },

  /**
   * Register a new agent
   */
  async registerAgent(data: RegisterAgentRequest): Promise<AgentInfo> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      const mockAgent: AgentInfo = {
        id: `agent-${Date.now()}`,
        name: data.name,
        version: data.version || "1.0.0",
        status: "online",
        lastSeen: Date.now(),
        systemInfo: {
          hostname: data.host,
          os: "linux",
          platform: "ubuntu",
          platformFamily: "debian",
          platformVersion: "22.04",
          kernelVersion: "5.15.0",
          kernelArch: "x86_64",
          virtualizationSystem: "kvm",
          virtualizationRole: "guest",
          hostId: `host-${Date.now()}`,
          uptime: 0,
          bootTime: Date.now(),
          procs: 100,
        },
        metrics: {
          cpu: {
            usage: 0,
            cores: 4,
            threads: 8,
            model: "Intel Xeon",
            frequency: 2400,
          },
          memory: {
            total: 16000000000,
            used: 0,
            free: 16000000000,
            available: 16000000000,
            usedPercent: 0,
          },
          disk: [],
          network: [],
        },
        labels: data.labels,
        config: data.config,
      };
      return mockAgent;
    }

    const rawResponse = await collectorClient.post<any>(
      AGENT_ENDPOINTS.BASE,
      data,
    );
    const dto = rawResponse.data ?? rawResponse;
    return transformAgent(dto);
  },

  /**
   * Update an existing agent
   */
  async updateAgent(id: string, data: UpdateAgentRequest): Promise<AgentInfo> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 300));
      const mockAgents = generateAgents(15);
      const agent = mockAgents.find((a) => a.id === id);
      if (!agent) {
        throw new Error(`Agent ${id} not found`);
      }
      const { host: _host, ...rest } = data;
      return { ...agent, ...rest };
    }

    const rawResponse = await collectorClient.put<any>(
      `${AGENT_ENDPOINTS.BASE}/${id}`,
      data,
    );
    const dto = rawResponse.data ?? rawResponse;
    return transformAgent(dto);
  },

  /**
   * Deregister (delete) an agent
   */
  async deregisterAgent(id: string): Promise<void> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      return;
    }

    await collectorClient.delete(`${AGENT_ENDPOINTS.BASE}/${id}`);
  },

  /**
   * Record agent heartbeat with metrics
   */
  async recordHeartbeat(id: string, data: HeartbeatRequest): Promise<void> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 100));
      return;
    }

    await collectorClient.post(AGENT_ENDPOINTS.HEARTBEAT(id), data);
  },

  /**
   * Get agent health history
   */
  async getAgentHealth(
    id: string,
    params?: HealthQueryParams,
  ): Promise<AgentHealthHistory> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 200));

      // Generate mock health history
      const now = Date.now();
      const checks: AgentHealthCheck[] = [];
      const limit = params?.limit || 100;

      for (let i = 0; i < limit; i++) {
        const isHealthy = Math.random() > 0.1;
        checks.push({
          id: `check-${i}`,
          agentId: id,
          status: isHealthy ? "healthy" : "unhealthy",
          responseTimeMs: Math.floor(Math.random() * 200) + 50,
          checkedAt: new Date(now - i * 60000).toISOString(),
        });
      }

      const healthyChecks = checks.filter((c) => c.status === "healthy").length;
      const totalResponseTime = checks.reduce(
        (sum, c) => sum + c.responseTimeMs,
        0,
      );

      return {
        agentId: id,
        checks,
        uptimePercent: (healthyChecks / checks.length) * 100,
        avgResponseTimeMs: totalResponseTime / checks.length,
      };
    }

    const rawResponse = await collectorClient.get<any>(
      AGENT_ENDPOINTS.HEALTH(id),
      { params },
    );

    // Backend returns { agentId, currentStatus, history[], total }
    // Frontend expects { agentId, checks[], uptimePercent, avgResponseTimeMs }
    const body = rawResponse.data ?? rawResponse;
    const checks: AgentHealthCheck[] = (body.history ?? body.checks ?? []).map(
      (h: any) => ({
        id: h.id,
        agentId: h.agentId,
        status: h.status,
        responseTimeMs: h.responseTimeMs ?? 0,
        errorMessage: h.errorMessage,
        metrics: h.metrics,
        checkedAt: typeof h.checkedAt === "string" ? h.checkedAt : new Date(h.checkedAt).toISOString(),
      }),
    );

    const healthyCount = checks.filter((c) => c.status === "healthy").length;
    const totalRt = checks.reduce((s, c) => s + c.responseTimeMs, 0);

    return {
      agentId: body.agentId,
      checks,
      uptimePercent: checks.length ? (healthyCount / checks.length) * 100 : 0,
      avgResponseTimeMs: checks.length ? totalRt / checks.length : 0,
    };
  },

  /**
   * Get agent statistics summary
   */
  async getAgentStats(): Promise<{
    total: number;
    online: number;
    offline: number;
    warning: number;
    byType: Record<string, number>;
    byProvider: Record<string, number>;
  }> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 200));

      const mockAgents = generateAgents(15);
      const online = mockAgents.filter((a) => a.status === "online").length;
      const offline = mockAgents.filter((a) => a.status === "offline").length;
      const warning = mockAgents.filter((a) => a.status === "warning").length;

      const byType: Record<string, number> = {};
      const byProvider: Record<string, number> = {};

      mockAgents.forEach((agent) => {
        const type = agent.labels?.type || "unknown";
        byType[type] = (byType[type] || 0) + 1;

        const provider = agent.host?.provider || "unknown";
        byProvider[provider] = (byProvider[provider] || 0) + 1;
      });

      return {
        total: mockAgents.length,
        online,
        offline,
        warning,
        byType,
        byProvider,
      };
    }

    const response = await collectorClient.get<{
      total: number;
      online: number;
      offline: number;
      warning: number;
      byType: Record<string, number>;
      byProvider: Record<string, number>;
    }>(`${AGENT_ENDPOINTS.BASE}/stats`);
    return response.data;
  },
};

export default agentsApi;
