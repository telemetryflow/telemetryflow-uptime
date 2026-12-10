/**
 * Infrastructure API client
 * Bridges backend VM monitoring endpoints to frontend InfraVirtualMachine types
 */

import { collectorClient } from "./collector";
import { config } from "@/config";
import { generateVirtualMachines } from "@/utils/telemetry";
import type { InfraVirtualMachine } from "@/types/agent";

// ==================== ENDPOINTS ====================

export const INFRA_ENDPOINTS = {
  VMS: "/api/v2/monitoring/vms",
  VM_BY_ID: (id: string) => `/api/v2/monitoring/vms/${id}`,
  VM_METRICS: (id: string) => `/api/v2/monitoring/vms/${id}/metrics`,
} as const;

// ==================== BACKEND DTO ====================

interface BackendVMDto {
  id: string;
  name: string;
  display_name?: string;
  hostname?: string;
  ip_addresses?: string[];
  provider: string;
  instance_type?: string;
  region?: string;
  zone?: string;
  status: string;
  os_type?: string;
  os_name?: string;
  os_version?: string;
  cpu_cores?: number;
  memory_gb?: number;
  disk_gb?: number;
  agent_id?: string;
  labels?: Record<string, string>;
  tags?: Record<string, string>;
  organization_id: string;
  workspace_id?: string;
  tenant_id?: string;
  last_seen?: string;
  created_at: string;
  updated_at: string;
  // Enriched by QueryVMsHandler from agent health checks
  latestMetrics?: {
    cpu?: { usage?: number; cores?: number };
    memory?: { total?: number; used?: number; usedPercent?: number; free?: number; available?: number };
    disk?: Array<{ path?: string; total?: number; used?: number; usedPercent?: number; free?: number }>;
    network?: Array<{ interface?: string; bytesRecv?: number; bytesSent?: number }>;
    loadAvg?: { load1?: number; load5?: number; load15?: number };
  };
  systemInfo?: {
    hostname?: string;
    os?: string;
    platform?: string;
    platformVersion?: string;
    kernelVersion?: string;
    kernelArch?: string;
    uptime?: number;
  };
}

// ==================== TRANSFORM ====================

function mapStatus(
  backendStatus: string,
): InfraVirtualMachine["status"] {
  const statusMap: Record<string, InfraVirtualMachine["status"]> = {
    running: "running",
    stopped: "stopped",
    pending: "pending",
    terminated: "terminated",
    degraded: "degraded",
    unknown: "stopped",
  };
  return statusMap[backendStatus] || "stopped";
}

function transformVM(dto: BackendVMDto): InfraVirtualMachine {
  const m = dto.latestMetrics;
  const si = dto.systemInfo;
  const status = mapStatus(dto.status);
  const isRunning = status === "running";

  // Sum disk metrics across mount points
  const diskTotal = m?.disk?.reduce((s, d) => s + (d.total || 0), 0) || (dto.disk_gb ? dto.disk_gb * 1024 * 1024 * 1024 : 0);
  const diskUsed = m?.disk?.reduce((s, d) => s + (d.used || 0), 0) || 0;
  const diskPercent = m?.disk?.[0]?.usedPercent || (diskTotal > 0 ? (diskUsed / diskTotal) * 100 : 0);

  // Sum network metrics across interfaces
  const netIn = m?.network?.reduce((s, n) => s + (n.bytesRecv || 0), 0) || 0;
  const netOut = m?.network?.reduce((s, n) => s + (n.bytesSent || 0), 0) || 0;

  const privateIps = dto.ip_addresses?.filter((ip) => ip.startsWith("10.") || ip.startsWith("172.") || ip.startsWith("192.168.")) || [];
  const publicIps = dto.ip_addresses?.filter((ip) => !ip.startsWith("10.") && !ip.startsWith("172.") && !ip.startsWith("192.168.")) || [];

  return {
    id: dto.id,
    name: dto.display_name || dto.name,
    hostname: dto.hostname,
    provider: dto.provider || "other",
    region: dto.region || "unknown",
    zone: dto.zone,
    instanceType: dto.instance_type || "unknown",
    status,
    os: si?.platform || dto.os_name || dto.os_type,
    publicIp: publicIps[0],
    privateIp: privateIps[0] || dto.ip_addresses?.[0],
    cpu: {
      usage: isRunning ? (m?.cpu?.usage ?? 0) : 0,
      cores: m?.cpu?.cores || dto.cpu_cores || 0,
    },
    memory: {
      total: m?.memory?.total || (dto.memory_gb ? dto.memory_gb * 1024 * 1024 * 1024 : 0),
      used: m?.memory?.used || 0,
      usedPercent: isRunning ? (m?.memory?.usedPercent ?? 0) : 0,
    },
    disk: {
      total: diskTotal,
      used: diskUsed,
      usedPercent: isRunning ? diskPercent : 0,
    },
    network: {
      bytesIn: netIn,
      bytesOut: netOut,
    },
    uptime: si?.uptime || 0,
    createdAt: new Date(dto.created_at).getTime(),
    labels: dto.labels,
  };
}

// ==================== API CLIENT ====================

export const infrastructureApi = {
  /**
   * List virtual machines with optional filters and pagination
   */
  async listVMs(params: {
    page?: number;
    limit?: number;
    provider?: string;
    status?: string;
    region?: string;
  } = {}): Promise<InfraVirtualMachine[]> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      return generateVirtualMachines(20);
    }

    const rawResponse = await collectorClient.get<any>(INFRA_ENDPOINTS.VMS, {
      params: {
        page: params.page || 1,
        limit: params.limit || 100,
        ...(params.provider && { provider: params.provider }),
        ...(params.status && { status: params.status }),
        ...(params.region && { region: params.region }),
      },
    });

    // collectorClient.get() already unwraps Axios response.data
    // Backend returns: { data: [...VMs], total, page, ... }
    // So rawResponse = { data: [...VMs], total, ... } and rawResponse.data = [...VMs]
    const body = rawResponse.data ?? rawResponse;
    const vmList: BackendVMDto[] = Array.isArray(body)
      ? body
      : (body.data ?? body.vms ?? []);

    return vmList.map(transformVM);
  },

  /**
   * Get a single VM by ID
   */
  async getVM(id: string): Promise<InfraVirtualMachine> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      const vms = generateVirtualMachines(20);
      const vm = vms.find((v) => v.id === id);
      if (!vm) throw new Error(`VM ${id} not found`);
      return vm;
    }

    const rawResponse = await collectorClient.get<any>(INFRA_ENDPOINTS.VM_BY_ID(id));

    const dto = rawResponse.data ?? rawResponse;
    return transformVM(dto);
  },

  /**
   * Get VM time-series metrics from ClickHouse
   */
  async getVMMetrics(
    id: string,
    params: { from?: string; to?: string; metricName?: string; limit?: number } = {},
  ): Promise<any[]> {
    if (config.useMock) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      return [];
    }

    const rawResponse = await collectorClient.get<any>(INFRA_ENDPOINTS.VM_METRICS(id), { params });
    const body = rawResponse.data ?? rawResponse;
    return body.metrics ?? [];
  },
};
