import { Injectable } from '@nestjs/common';

import {
  DetectedSource,
  RecommendedSource,
} from '../../infrastructure/persistence/entities/K8sTrafficSource.entity';
import {
  AggregatedFlowRow,
  DnsRow,
  DropRow,
  TopPathRow,
  TrafficFlowRepository,
} from '../../infrastructure/persistence/repositories/TrafficFlowRepository';
import { TrafficSourceRepository } from '../../infrastructure/persistence/repositories/TrafficSourceRepository';

const DEFAULT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

export interface SourcesView {
  cluster: Record<string, unknown> | null;
  active: string;
  detected: DetectedSource[];
  notDetected: string[];
  recommended: RecommendedSource | null;
}

export interface TrafficOverview {
  summary: {
    totalFlows: number;
    requestRate: number;
    errorRate: number;
    droppedFlows: number;
    activeSource: string;
    servicePairs: number;
    dnsQueries: number;
  };
  topTalkers: Array<{ workload: string; requestRate: number }>;
}

/** Default a time window to [now - 15m, now] when the caller omits it. */
function resolveWindow(from?: string, to?: string): { from: string; to: string } {
  const toTime = to ? new Date(to) : new Date();
  const fromTime = from ? new Date(from) : new Date(toTime.getTime() - DEFAULT_WINDOW_MS);
  return { from: fromTime.toISOString(), to: toTime.toISOString() };
}

/** Read-side orchestration over persisted traffic flows + source detection. */
@Injectable()
export class TrafficQueryService {
  constructor(
    private readonly flowRepo: TrafficFlowRepository,
    private readonly sourceRepo: TrafficSourceRepository,
  ) {}

  async getSources(organizationId: string, clusterId: string): Promise<SourcesView> {
    const row = await this.sourceRepo.findByCluster(organizationId, clusterId);
    if (!row) {
      return { cluster: null, active: '', detected: [], notDetected: [], recommended: null };
    }
    return {
      cluster: row.clusterInfo ?? null,
      active: row.active,
      detected: row.detected ?? [],
      notDetected: row.notDetected ?? [],
      recommended: row.recommended ?? null,
    };
  }

  async getFlows(params: {
    organizationId: string;
    clusterId: string;
    namespace?: string;
    from?: string;
    to?: string;
    limit?: number;
    offset?: number;
  }): Promise<{ items: AggregatedFlowRow[]; total: number }> {
    const w = resolveWindow(params.from, params.to);
    return this.flowRepo.getAggregatedFlows({
      organizationId: params.organizationId,
      clusterId: params.clusterId,
      namespace: params.namespace,
      from: w.from,
      to: w.to,
      limit: params.limit ?? 100,
      offset: params.offset ?? 0,
    });
  }

  async getTopPaths(params: {
    organizationId: string;
    clusterId: string;
    from?: string;
    to?: string;
    limit?: number;
  }): Promise<{ items: TopPathRow[] }> {
    const w = resolveWindow(params.from, params.to);
    const items = await this.flowRepo.getTopPaths({
      organizationId: params.organizationId,
      clusterId: params.clusterId,
      from: w.from,
      to: w.to,
      limit: params.limit ?? 20,
    });
    return { items };
  }

  async getDns(params: {
    organizationId: string;
    clusterId: string;
    from?: string;
    to?: string;
    limit?: number;
  }): Promise<{ items: DnsRow[] }> {
    const w = resolveWindow(params.from, params.to);
    const items = await this.flowRepo.getDns({
      organizationId: params.organizationId,
      clusterId: params.clusterId,
      from: w.from,
      to: w.to,
      limit: params.limit ?? 20,
    });
    return { items };
  }

  async getDrops(params: {
    organizationId: string;
    clusterId: string;
    from?: string;
    to?: string;
    limit?: number;
  }): Promise<{ items: DropRow[] }> {
    const w = resolveWindow(params.from, params.to);
    const items = await this.flowRepo.getDrops({
      organizationId: params.organizationId,
      clusterId: params.clusterId,
      from: w.from,
      to: w.to,
      limit: params.limit ?? 20,
    });
    return { items };
  }

  async getOverview(params: {
    organizationId: string;
    clusterId: string;
    from?: string;
    to?: string;
  }): Promise<TrafficOverview> {
    const w = resolveWindow(params.from, params.to);
    const [stats, source] = await Promise.all([
      this.flowRepo.getOverview({
        organizationId: params.organizationId,
        clusterId: params.clusterId,
        from: w.from,
        to: w.to,
      }),
      this.sourceRepo.findByCluster(params.organizationId, params.clusterId),
    ]);
    return {
      summary: {
        totalFlows: stats.totalFlows,
        requestRate: stats.requestRate,
        errorRate: stats.errorRate,
        droppedFlows: stats.droppedFlows,
        activeSource: source?.active ?? '',
        servicePairs: stats.servicePairs,
        dnsQueries: stats.dnsQueries,
      },
      topTalkers: stats.topTalkers,
    };
  }
}
