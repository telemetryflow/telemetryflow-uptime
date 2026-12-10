import { iamClient } from "./iam";
import { config } from "@/config";
import { MOCK_CACHE_INSTANCES } from "@/mocks/cache-monitoring-data";

export interface CacheInventoryInstance {
  id: string;
  name: string;
  type: "redis" | "memcache" | "valkey";
  host: string;
  port: number;
  status: string;
  lastSeenAt?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface CacheInventoryListResponse {
  instances: CacheInventoryInstance[];
  total: number;
  page: number;
  pageSize: number;
}

export interface CacheInventoryStats {
  total: number;
  byType: Record<string, number>;
  byStatus: Record<string, number>;
  healthy: number;
  degraded: number;
  unreachable: number;
  unknown: number;
}

const BASE = "/cache-monitoring/inventory";

export const ENDPOINTS = {
  LIST: BASE,
  DETAIL: (id: string) => `${BASE}/${id}`,
  STATS: `${BASE}/stats`,
} as const;

function mapMockInstance(raw: (typeof MOCK_CACHE_INSTANCES)[number]): CacheInventoryInstance {
  return {
    id: raw.id,
    name: raw.name,
    type: raw.type,
    host: raw.host,
    port: raw.port,
    status: raw.status,
    lastSeenAt: raw.lastSeenAt,
    metadata: { ...raw.tags, version: raw.version, mode: raw.mode },
    createdAt: new Date(Date.now() - 86400000).toISOString(),
    updatedAt: raw.lastSeenAt,
  };
}

export async function listCacheInventory(params?: {
  type?: string;
  status?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}): Promise<CacheInventoryListResponse> {
  if (config.useMock) {
    let instances = MOCK_CACHE_INSTANCES.map(mapMockInstance);

    if (params?.type) {
      const types = params.type.split(",").map((t) => t.trim()).filter(Boolean);
      if (types.length) instances = instances.filter((i) => types.includes(i.type));
    }
    if (params?.status) {
      const statuses = params.status.split(",").map((s) => s.trim()).filter(Boolean);
      if (statuses.length) instances = instances.filter((i) => statuses.includes(i.status));
    }
    if (params?.search) {
      const q = params.search.toLowerCase();
      instances = instances.filter(
        (i) => i.name.toLowerCase().includes(q) || i.host.toLowerCase().includes(q),
      );
    }

    const page = params?.page ?? 1;
    const pageSize = params?.pageSize ?? 50;
    const total = instances.length;
    const start = (page - 1) * pageSize;
    return {
      instances: instances.slice(start, start + pageSize),
      total,
      page,
      pageSize,
    };
  }

  const data = await iamClient.get<CacheInventoryListResponse | { instances?: CacheInventoryInstance[] }>(
    ENDPOINTS.LIST,
    { params },
  );
  if (Array.isArray((data as any)?.instances)) {
    const list = (data as any).instances as CacheInventoryInstance[];
    return {
      instances: list,
      total: (data as any).total ?? list.length,
      page: (data as any).page ?? params?.page ?? 1,
      pageSize: (data as any).pageSize ?? params?.pageSize ?? 50,
    };
  }
  return data as CacheInventoryListResponse;
}

export async function getCacheInventoryInstance(
  id: string,
): Promise<CacheInventoryInstance | null> {
  if (config.useMock) {
    const raw = MOCK_CACHE_INSTANCES.find((i) => i.id === id);
    return raw ? mapMockInstance(raw) : null;
  }
  const data = await iamClient.get<{ instance?: CacheInventoryInstance } | CacheInventoryInstance>(
    ENDPOINTS.DETAIL(id),
  );
  return (data as { instance?: CacheInventoryInstance })?.instance ?? (data as CacheInventoryInstance) ?? null;
}

export async function getCacheInventoryStats(): Promise<CacheInventoryStats> {
  if (config.useMock) {
    const instances = MOCK_CACHE_INSTANCES;
    const byType: Record<string, number> = {};
    const byStatus: Record<string, number> = {};
    let healthy = 0;
    let degraded = 0;
    let unreachable = 0;
    let unknown = 0;

    for (const inst of instances) {
      byType[inst.type] = (byType[inst.type] ?? 0) + 1;
      byStatus[inst.status] = (byStatus[inst.status] ?? 0) + 1;
      switch (inst.status) {
        case "healthy":
          healthy++;
          break;
        case "degraded":
          degraded++;
          break;
        case "unreachable":
          unreachable++;
          break;
        default:
          unknown++;
          break;
      }
    }

    return {
      total: instances.length,
      byType,
      byStatus,
      healthy,
      degraded,
      unreachable,
      unknown,
    };
  }
  return iamClient.get<CacheInventoryStats>(ENDPOINTS.STATS);
}
